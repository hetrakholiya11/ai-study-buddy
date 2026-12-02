import API from './api';

export const noteFileBytes = 10 * 1024 * 1024;
export const noteTextBytes = 90_000;
export const studyFileTypes = '.pdf,.txt,.docx,.pptx';

function itemPath(path, id) {
  return path + '/' + encodeURIComponent(id);
}

function payload(response, key) {
  if (response.data?.success !== true || response.data[key] == null) {
    throw new Error('Study Buddy returned an incomplete response.');
  }
  return response.data[key];
}

function materialBody(files, fields) {
  if (files?.length) {
    const form = new FormData();
    files.forEach((file) => form.append('files', file, file.name));
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    return form;
  }
  if (new Blob([JSON.stringify(fields)]).size > noteTextBytes) {
    throw new Error('The study material is too long. Try a shorter section.');
  }
  return fields;
}

const chats = '/chats';
const notes = '/notes/history';
const shared = '/notes/public';
const quizzes = '/quiz';
const roadmaps = '/roadmaps';
const configuration = (signal) => ({ signal });
const longRequest = (signal) => ({ signal, timeout: 120_000 });

export const aiService = {
  getChats: async (_key, signal) => payload(await API.get(chats, configuration(signal)), 'chats'),
  getChat: async (id, signal) => payload(await API.get(itemPath(chats, id), configuration(signal)), 'chat'),
  createChat: async (details, signal) => payload(await API.post(chats, details, configuration(signal)), 'chat'),
  importChat: async (details) => payload(await API.post(chats + '/import', details), 'chat'),
  sendChatMessage: async (id, message, requestId, signal) =>
    payload(await API.post(itemPath(chats, id) + '/message', { message, requestId }, longRequest(signal)), 'chat'),
  renameChat: async (id, title) => payload(await API.put(itemPath(chats, id) + '/title', { title }), 'chat'),
  deleteChat: async (id) => API.delete(itemPath(chats, id)),

  getSummaries: async (_key, signal) => payload(await API.get(notes, configuration(signal)), 'summaries'),
  getSummary: async (id, signal) => payload(await API.get(itemPath(notes, id), configuration(signal)), 'summary'),
  summarizeNotes: async (files, text, signal) =>
    payload(await API.post('/notes/summarize', materialBody(files, { text }), longRequest(signal)), 'summary'),
  deleteSummary: async (id) => API.delete(itemPath(notes, id)),
  generateScenarios: async (id, signal) =>
    payload(await API.post(itemPath(notes, id) + '/scenarios', {}, longRequest(signal)), 'summary'),
  shareSummary: async (id, sharedStatus) =>
    payload(await API.put(itemPath(notes, id) + '/share', { shared: sharedStatus }), 'summary'),
  getPublicSummary: async (id, signal) =>
    payload(await API.get(itemPath(shared, id), { signal, skipAuth: true }), 'summary'),
  async getSummaryPDF(id, publicLink = false) {
    const { data } = await API.get(itemPath(publicLink ? shared : notes, id) + '/pdf', {
      responseType: 'blob', skipAuth: publicLink,
    });
    if (data.type !== 'application/pdf') throw new Error('The PDF is unavailable.');
    return data;
  },

  getQuizzes: async (_key, signal) => payload(await API.get(quizzes + '/history', configuration(signal)), 'quizzes'),
  getQuiz: async (id, signal) => payload(await API.get(itemPath(quizzes, id), configuration(signal)), 'quiz'),
  generateQuiz: async ({ files, ...fields }, signal) =>
    payload(await API.post(quizzes + '/generate', materialBody(files, fields), longRequest(signal)), 'quiz'),
  submitQuiz: async (id, selectedAnswers) =>
    payload(await API.put(itemPath(quizzes, id) + '/submit', { selectedAnswers }), 'quiz'),
  deleteQuiz: async (id) => API.delete(itemPath(quizzes, id)),

  getRoadmaps: async (_key, signal) => payload(await API.get(roadmaps + '/history', configuration(signal)), 'roadmaps'),
  getRoadmap: async (id, signal) => payload(await API.get(itemPath(roadmaps, id), configuration(signal)), 'roadmap'),
  generateRoadmap: async ({ files, ...fields }, signal) =>
    payload(await API.post(roadmaps + '/generate', materialBody(files, fields), longRequest(signal)), 'roadmap'),
  toggleRoadmapTask: async (id, moduleId, taskId, completed) =>
    payload(await API.put(itemPath(roadmaps, id) + '/task', { moduleId, taskId, completed }), 'roadmap'),
  deleteRoadmap: async (id) => API.delete(itemPath(roadmaps, id)),
};
