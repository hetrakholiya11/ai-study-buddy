import gemini from '../services/geminiService.js';
import User from '../models/User.js';
import Chat from '../models/Chat.js';
import Quiz from '../models/Quiz.js';
import Summary from '../models/Summary.js';
import { readMaterials, materialLimit } from '../utils/studyMaterials.js';
import { fail, fieldText, ownerFilter, publicFilter, requireItem, studyRoute } from '../utils/studyRequest.js';
import { generateSummaryPDF } from '../utils/pdfGenerator.js';

const summaryFields = 'title summaryText chatId shared scenarios createdAt updatedAt';
const publicSummaryFields = 'title summaryText scenarios createdAt';
const summaryHistoryFields = 'title chatId shared createdAt updatedAt';
const quizMeta = 'title difficulty score completed questionCount createdAt updatedAt';
const quizCounts = new Set([3, 5, 10]);
const levels = new Set(['Easy', 'Medium', 'Hard']);

function visibleQuiz(quiz) {
  const data = quiz.toJSON();
  if (!data.completed) {
    data.questions = data.questions.map(({ _id, id, question, options }) => ({ _id, id, question, options }));
  }
  return data;
}

async function countActivity(req, field) {
  try {
    await User.updateOne({ _id: req.user.id }, { $inc: { [field]: 1 } });
  } catch (error) {
    console.error('Could not update study activity', error.name);
  }
}

export const chatWithBuddy = studyRoute(async (req, res) => {
  const content = fieldText(req.body.message, 2500, 'Question');
  if (!content) fail(400, 'Enter a question.');
  const messages = req.body.history ?? [];
  if (!Array.isArray(messages) || messages.length > 50 || messages.some((message) =>
    !['user', 'assistant'].includes(message?.role) || typeof message.content !== 'string')) fail(400, 'Invalid chat history.');
  const reply = await gemini.chat(content, messages);
  res.json({ success: true, message: { role: 'assistant', content: reply, timestamp: new Date().toISOString() } });
});

export const summarizeNotesFile = studyRoute(async (req, res) => {
  const { text, names } = await readMaterials(req);
  if (!text) fail(400, 'Upload files or paste some notes first.');
  const summaryText = (await gemini.summarize(text)).trim();
  if (!summaryText) fail(502, 'No summary was generated.');
  const title = (names.join(', ') || text.replace(/\s+/g, ' ')).slice(0, 80);
  const chat = await Chat.create({ userId: req.user.id, title: 'Notes: ' + title, notesContext: text, notesName: title, messages: [] });
  let created;
  try {
    created = await Summary.create({ userId: req.user.id, title, content: text, summaryText, chatId: chat.id });
  } catch (error) {
    await Chat.deleteOne({ _id: chat.id, userId: req.user.id }).catch(() => {});
    throw error;
  }
  await countActivity(req, 'summariesGenerated');
  const summary = await Summary.findById(created.id).select(summaryFields);
  res.status(201).json({ success: true, summary });
});

export const getUserSummaries = studyRoute(async (req, res) => {
  const summaries = await Summary.find({ userId: req.user.id }).select(summaryHistoryFields).sort({ createdAt: -1 });
  res.json({ success: true, summaries });
});

export const getSummaryById = studyRoute(async (req, res) => {
  const summary = requireItem(await Summary.findOne(ownerFilter(req)).select(summaryFields), 'Summary not found.');
  res.json({ success: true, summary });
});

export const deleteSummary = studyRoute(async (req, res) => {
  const summary = requireItem(await Summary.findOneAndDelete(ownerFilter(req)), 'Summary not found.');
  // Both records are owner scoped. A previously deleted chat does not block summary deletion.
  await Chat.deleteOne({ _id: summary.chatId, userId: req.user.id });
  res.json({ success: true });
});

export const generateScenariosForSummary = studyRoute(async (req, res) => {
  const filter = ownerFilter(req);
  const current = requireItem(await Summary.findOne(filter).select('content'), 'Summary not found.');
  const generated = await gemini.generateExamScenarios(current.content);
  const scenarios = Array.isArray(generated) ? generated.slice(0, 4).flatMap((item, index) =>
    ['scenario', 'question', 'answer', 'explanation'].every((key) => typeof item?.[key] === 'string' && item[key].trim())
      ? [{ id: index + 1, scenario: item.scenario, question: item.question, answer: item.answer, explanation: item.explanation }]
      : [],
  ) : [];
  if (!scenarios.length) fail(502, 'No usable scenarios were generated.');
  const summary = requireItem(await Summary.findOneAndUpdate(filter, { shared: false, scenarios }, { new: true }).select(summaryFields), 'Summary not found.');
  res.json({ success: true, summary });
});

export const shareSummary = studyRoute(async (req, res) => {
  if (typeof req.body.shared !== 'boolean') fail(400, 'Choose whether to share this summary.');
  const summary = requireItem(await Summary.findOneAndUpdate(ownerFilter(req), { shared: req.body.shared }, { new: true }).select(summaryFields), 'Summary not found.');
  res.json({ success: true, summary });
});

export const getPublicSummaryById = studyRoute(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const summary = requireItem(await Summary.findOne(publicFilter(req.params.id)).select(publicSummaryFields), 'Shared summary not found.');
  res.json({ success: true, summary });
});

async function downloadPDF(res, filter) {
  res.set('Cache-Control', 'no-store');
  const summary = requireItem(await Summary.findOne(filter).select(publicSummaryFields), 'Summary not found.');
  const title = summary.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  res.attachment((title || 'studybuddy') + '-summary.pdf');
  generateSummaryPDF(summary, res);
}

export const downloadSummaryPDF = studyRoute((req, res) => downloadPDF(res, ownerFilter(req)));
export const downloadPublicSummaryPDF = studyRoute((req, res) => downloadPDF(res, publicFilter(req.params.id)));

export const generateQuizFromNotes = studyRoute(async (req, res) => {
  const { text, names } = await readMaterials(req);
  const count = Number(req.body.numQuestions ?? 5);
  const difficulty = fieldText(req.body.difficulty, 10, 'Difficulty') || 'Medium';
  if (!quizCounts.has(count) || !levels.has(difficulty)) fail(400, 'Choose a valid question count and difficulty.');
  const subject = fieldText(req.body.subject, 300, 'Topic');
  const summaryId = fieldText(req.body.summaryId, 24, 'Summary key');
  let material = text;
  let topic = names.join(', ') || subject || text.replace(/\s+/g, ' ');
  let sourceSummaryId;
  if (!material && summaryId) {
    const summary = requireItem(await Summary.findOne(ownerFilter(req, summaryId)).select('content title'), 'Selected summary not found.');
    material = summary.content;
    topic = summary.title;
    sourceSummaryId = summary._id;
  }
  if (!material) material = topic = subject;
  if (!material) fail(400, 'Choose a topic, saved summary, or upload study material.');

  const generated = await gemini.generateQuiz('Difficulty: ' + difficulty + '\n' + material.slice(0, materialLimit), count);
  const questions = Array.isArray(generated) ? generated.filter((item) =>
    typeof item?.question === 'string' && item.question.trim() &&
    Array.isArray(item.options) && item.options.length >= 2 &&
    item.options.every((option) => typeof option === 'string' && option.trim()) &&
    Number.isInteger(item.correctAnswer) && item.correctAnswer >= 0 && item.correctAnswer < item.options.length,
  ).slice(0, count).map((item, index) => ({
    id: index + 1, question: item.question, options: item.options, correctAnswer: item.correctAnswer,
    explanation: typeof item.explanation === 'string' && item.explanation.trim() ? item.explanation : 'Review this concept in your study material.',
  })) : [];
  if (!questions.length) fail(502, 'No usable quiz questions were generated.');
  const quiz = await Quiz.create({
    userId: req.user.id, title: topic.slice(0, 80) + ' Quiz', difficulty,
    questions, questionCount: questions.length, sourceSummaryId,
  });
  res.status(201).json({ success: true, quiz: visibleQuiz(quiz) });
});

export const getUserQuizzes = studyRoute(async (req, res) => {
  const quizzes = await Quiz.find({ userId: req.user.id }).select(quizMeta + ' questions._id').sort({ createdAt: -1 }).lean();
  res.json({ success: true, quizzes: quizzes.map(({ questions, ...quiz }) => ({ ...quiz, questionCount: quiz.questionCount ?? questions?.length ?? 0 })) });
});

export const getQuizById = studyRoute(async (req, res) => {
  const quiz = requireItem(await Quiz.findOne(ownerFilter(req)), 'Quiz not found.');
  res.json({ success: true, quiz: visibleQuiz(quiz) });
});

export const submitQuizResult = studyRoute(async (req, res) => {
  const filter = ownerFilter(req);
  const current = requireItem(await Quiz.findOne(filter), 'Quiz not found.');
  if (current.completed) return res.json({ success: true, quiz: visibleQuiz(current) });
  const answers = req.body.selectedAnswers ?? {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) fail(400, 'Invalid quiz answers.');
  const selectedAnswers = {};
  let score = 0;
  Object.entries(answers).forEach(([index, answer]) => {
    const question = /^\d+$/.test(index) ? current.questions[Number(index)] : null;
    if (!question || !Number.isInteger(answer) || answer < 0 || answer >= question.options.length) fail(400, 'Invalid quiz answer.');
    const key = String(Number(index));
    if (Object.hasOwn(selectedAnswers, key)) fail(400, 'Duplicate quiz answer.');
    selectedAnswers[key] = answer;
    if (answer === question.correctAnswer) score++;
  });
  const submitted = await Quiz.findOneAndUpdate({ ...filter, completed: { $ne: true } }, {
    selectedAnswers, score, completed: true,
  }, { new: true });
  if (submitted) await countActivity(req, 'quizzesCompleted');
  const quiz = requireItem(submitted ?? await Quiz.findOne(filter), 'Quiz not found.');
  res.json({ success: true, quiz: visibleQuiz(quiz) });
});

export const deleteQuiz = studyRoute(async (req, res) => {
  requireItem(await Quiz.findOneAndDelete(ownerFilter(req)), 'Quiz not found.');
  res.json({ success: true });
});
