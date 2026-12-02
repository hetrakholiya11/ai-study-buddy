import Chat from '../models/Chat.js';
import gemini from '../services/geminiService.js';
import { fail, fieldText, ownerFilter, requireItem, studyRoute } from '../utils/studyRequest.js';
import { materialLimit } from '../utils/studyMaterials.js';

const chatFields = 'title notesName messages createdAt updatedAt';
const historyFields = 'title notesName localId createdAt updatedAt';

export const getUserChats = studyRoute(async (req, res) => {
  const chats = await Chat.find({ userId: req.user.id }).select(historyFields).sort({ updatedAt: -1 });
  res.json({ success: true, chats });
});

export const getChatById = studyRoute(async (req, res) => {
  const chat = requireItem(await Chat.findOne(ownerFilter(req)).select(chatFields), 'Conversation not found.');
  res.json({ success: true, chat });
});

export const createChat = studyRoute(async (req, res) => {
  const title = fieldText(req.body.title, 150, 'Title') || 'New conversation';
  const notesContext = fieldText(req.body.notesContext, materialLimit, 'Chat context');
  const notesName = fieldText(req.body.notesName, 180, 'Source name');
  const created = await Chat.create({ userId: req.user.id, title, notesContext, notesName, messages: [] });
  const chat = await Chat.findById(created.id).select(chatFields);
  res.status(201).json({ success: true, chat });
});

export const importChat = studyRoute(async (req, res) => {
  const localId = fieldText(req.body.localId, 120, 'Conversation key');
  const title = fieldText(req.body.title, 150, 'Title');
  const { messages } = req.body;
  if (!localId || !title || !Array.isArray(messages)) fail(400, 'Choose a conversation to import.');
  const imported = messages.map((message) => {
    if (!['user', 'assistant'].includes(message?.role)) fail(400, 'Invalid message.');
    const content = fieldText(message.content, 65_000, 'Message');
    if (!content) fail(400, 'Imported messages must contain text.');
    return { role: message.role, content };
  });
  const filter = { userId: req.user.id, localId };
  const chat = await Chat.findOneAndUpdate(filter, { $setOnInsert: { title, messages: imported } }, {
    upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true,
  }).select(chatFields);
  res.status(201).json({ success: true, chat });
});

export const sendMessageInChat = studyRoute(async (req, res) => {
  const content = fieldText(req.body.message, 2500, 'Question');
  const requestId = fieldText(req.body.requestId, 120, 'Message key');
  if (!content) fail(400, 'Enter a question.');
  const filter = ownerFilter(req);
  const current = requireItem(await Chat.findOne(filter), 'Conversation not found.');
  if (requestId && current.messages.some((item) => item.requestId === requestId)) {
    const chat = await Chat.findOne(filter).select(chatFields);
    return res.json({ success: true, chat });
  }

  const history = [];
  for (const message of current.messages) {
    if (message.role === 'user') {
      if (history.at(-1)?.role === 'user') history.pop();
      history.push({ role: 'user', content: message.content });
    } else if (history.at(-1)?.role === 'user') {
      history.push({ role: 'assistant', content: message.content.slice(0, 3500) });
    }
  }
  if (history.at(-1)?.role === 'user') history.pop();

  const reply = (await gemini.chat(content, history.slice(-12), current.notesContext)).trim();
  if (!reply) fail(502, 'No reply was generated.');
  const firstUserMessage = !current.messages.some(({ role }) => role === 'user');
  const chat = await Chat.findOneAndUpdate(
    { ...filter, __v: current.__v },
    {
      $push: { messages: { $each: [{ role: 'user', content, requestId }, { role: 'assistant', content: reply }] } },
      $inc: { __v: 1 },
      ...(firstUserMessage && current.title === 'New conversation'
        ? { $set: { title: content.replace(/\s+/g, ' ').slice(0, 80) } }
        : {}),
    },
    { new: true },
  ).select(chatFields);
  if (!chat) fail(409, 'This conversation changed. Reopen it and retry your question.');
  res.json({ success: true, chat });
});

export const updateChatTitle = studyRoute(async (req, res) => {
  const title = fieldText(req.body.title, 150, 'Title');
  if (!title) fail(400, 'Enter a title.');
  const chat = requireItem(await Chat.findOneAndUpdate(ownerFilter(req), { $set: { title }, $inc: { __v: 1 } }, {
    new: true, runValidators: true,
  }).select(chatFields), 'Conversation not found.');
  res.json({ success: true, chat });
});

export const deleteChat = studyRoute(async (req, res) => {
  requireItem(await Chat.findOneAndDelete(ownerFilter(req)), 'Conversation not found.');
  res.json({ success: true });
});
