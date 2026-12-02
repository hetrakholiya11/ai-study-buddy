import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { after, before, mock, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import Quiz from '../models/Quiz.js';
import Feedback from '../models/Feedback.js';
import gemini from '../services/geminiService.js';

const database = 'studybuddy_test_' + randomUUID().replaceAll('-', '');
const mail = new Map();
const servers = [];
const frontendOrigin = 'https://study.example.edu';
const password = 'SampleStudentPassword42';
let api;

async function startApi(limits) {
  const app = createApp({
    env: { FRONTEND_ORIGINS: frontendOrigin, NODE_ENV: 'test' },
    mailer: async (address, token) => { mail.set(address, token); },
    limits: { registration: 30, ...limits },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  servers.push(server);
  return 'http://127.0.0.1:' + server.address().port + '/api';
}

before(async () => {
  const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017';
  // Supplying a separate dbName prevents the suite from writing to the URI's named database.
  await mongoose.connect(uri, { dbName: database, serverSelectionTimeoutMS: 5000 });
  assert.equal(mongoose.connection.name, database);
  await Promise.all([User.init(), Session.init(), Quiz.init()]);
  mock.method(gemini, 'summarize', async (material) => '## Main idea\n' + material);
  mock.method(gemini, 'chat', async (question, _history, context) => context + '\n' + question);
  mock.method(gemini, 'generateExamScenarios', async () => [{
    scenario: 'A plant leans toward a window.', question: 'Why does it lean?',
    answer: 'Phototropism.', explanation: 'Light affects the direction of growth.',
  }]);
  mock.method(gemini, 'generateQuiz', async (_context, count) => Array.from({ length: count }, (_, index) => ({
    question: 'Plant biology question ' + (index + 1), options: ['Chloroplast', 'Nucleus'],
    correctAnswer: 0, explanation: 'Chloroplasts are the site of photosynthesis.',
  })));
  mock.method(gemini, 'deconstructSyllabus', async () => ({
    title: 'Plant biology', modules: [{ title: 'Cells', description: 'Study plant cells.',
      duration: 'Week 1', tasks: [{ name: 'Draw a cell' }, { name: 'Label organelles' }] }],
  }));
  api = await startApi();
});

after(async () => {
  mock.restoreAll();
  try {
    await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === database) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
});

async function request(path, { method = 'GET', token, body, status = 200, headers = {}, base = api } = {}) {
  const requestHeaders = { ...headers };
  if (token) requestHeaders.Authorization = 'Bearer ' + token;
  if (body && !(body instanceof FormData)) requestHeaders['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {
    method,
    headers: requestHeaders,
    body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, status, method + ' ' + path + ' ' + (response.status === status ? '' : await response.text()));
  return response;
}

async function json(path, options) {
  return (await request(path, options)).json();
}

test('anonymous feedback is validated, saved privately, and rate-limited', async () => {
  await request('/feedback', { method: 'POST', body: { message: '   ' }, status: 400 });
  await request('/feedback', { method: 'POST', body: { message: 'a'.repeat(2001) }, status: 400 });

  const base = await startApi({ feedback: 1 });
  const message = 'I would like more practice examples.';
  const response = await json('/feedback', {
    base, method: 'POST', body: { message: '  ' + message + '  ', email: 'unused@example.test' }, status: 201,
  });
  assert.deepEqual(response, { success: true });
  const stored = await Feedback.findOne({ message }).lean();
  assert.equal(stored.message, message);
  assert.ok(stored.createdAt instanceof Date);
  assert.equal(stored.email, undefined);
  assert.equal(Feedback.collection.name, 'feedback');

  await request('/feedback', { base, status: 404 });
  const limited = await request('/feedback', { base, method: 'POST', body: { message: 'Another idea.' }, status: 429 });
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});

function register(email) {
  return json('/auth/register', { method: 'POST', status: 201, body: { name: 'Study Student', email, password } });
}

function login(email, details = {}) {
  return json('/auth/login', { method: 'POST', ...details, body: { email, password, ...details.body } });
}

async function resetDelivery(address) {
  for (let elapsed = 0; elapsed < 4000; elapsed += 25) {
    if (mail.has(address)) return mail.get(address);
    await wait(25);
  }
  assert.fail('Reset email was not queued.');
}

test('student email formats, legacy accounts, hashed sessions, logout and password reset', async () => {
  const original = 'Student+Chem@Campus.Education';
  const normalized = original.toLowerCase();
  const first = await register(original);
  assert.equal(first.user.email, normalized);
  assert.equal(first.user.password, undefined);
  const saved = await Session.findOne({ userId: first.user.id }).lean();
  assert.ok(saved.tokenHash);
  assert.notEqual(saved.tokenHash, first.token);
  assert.ok(saved.expiresAt > new Date());

  await request('/auth/register', { method: 'POST', status: 409, body: { name: 'Duplicate', email: original.toUpperCase(), password } });
  await request('/auth/login', { method: 'POST', status: 400, body: { email: { nested: 'email' }, password } });
  await User.create({ name: 'Legacy student', email: 'Legacy@Campus.edu', password });
  assert.equal((await login('legacy@campus.edu')).user.email, 'Legacy@Campus.edu');

  const second = await login(normalized);
  await request('/auth/logout', { method: 'POST', token: first.token, status: 204 });
  await request('/auth/profile', { token: first.token, status: 401 });
  await request('/auth/profile', { token: second.token });
  assert.deepEqual(await json('/auth/password-reset', { method: 'POST', body: { email: 'unknown@campus.education' }, status: 202 }), { success: true });
  assert.deepEqual(await json('/auth/password-reset', { method: 'POST', body: { email: original }, status: 202 }), { success: true });
  const token = await resetDelivery(normalized);
  assert.equal(mail.has('unknown@campus.education'), false);
  assert.notEqual((await User.findById(first.user.id).select('+resetTokenHash')).resetTokenHash, token);
  const body = { token, password: 'ANewStudentPassword78' };
  await request('/auth/password-reset/confirm', { method: 'POST', body, status: 204 });
  await request('/auth/password-reset/confirm', { method: 'POST', body, status: 400 });
  await request('/auth/profile', { token: second.token, status: 401 });
  await login(original, { status: 401 });
  const fresh = await login(original, { body: { password: body.password } });
  await Session.updateOne({ userId: fresh.user.id }, { expiresAt: new Date(0) });
  await request('/auth/profile', { token: fresh.token, status: 401 });
});

test('origin allowlist blocks untrusted browser requests before state changes', async () => {
  const allowed = await request('/auth/profile', {
    method: 'OPTIONS',
    headers: { Origin: frontendOrigin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' },
    status: 204,
  });
  assert.equal(allowed.headers.get('access-control-allow-origin'), frontendOrigin);
  const forbidden = await request('/auth/register', {
    method: 'POST', headers: { Origin: 'https://another.example.edu' }, status: 403,
    body: { name: 'Untrusted', email: 'blocked@campus.edu', password },
  });
  assert.equal(forbidden.headers.get('access-control-allow-origin'), null);
  assert.equal(await User.exists({ email: 'blocked@campus.edu' }), null);
});

test('login, upload and shared AI budgets return Retry-After and isolate student accounts', async () => {
  const base = await startApi({ login: 2, uploads: 1, ai: 2 });
  const one = await register('limits-one@campus.edu');
  const two = await register('limits-two@campus.edu');
  for (let index = 0; index < 2; index++) await login(one.user.email, { base, status: 401, body: { password: 'wrong password' } });
  const loginLimit = await request('/auth/login', { base, method: 'POST', status: 429, body: { email: one.user.email, password } });
  assert.ok(Number(loginLimit.headers.get('retry-after')) > 0);

  const upload = () => {
    const form = new FormData();
    form.append('files', new Blob(['Plant cells use light.']), 'notes.txt');
    return form;
  };
  await request('/notes/summarize', { base, method: 'POST', body: upload(), token: one.token, status: 201 });
  const uploadLimit = await request('/notes/summarize', { base, method: 'POST', body: upload(), token: one.token, status: 429 });
  assert.ok(Number(uploadLimit.headers.get('retry-after')) > 0);
  await request('/quiz/generate', { base, method: 'POST', body: { subject: 'Plant cells' }, token: one.token, status: 429 });
  await request('/quiz/generate', { base, method: 'POST', body: { subject: 'Plant cells' }, token: two.token, status: 201 });
});

test('capstone workflow: uploaded notes, private chat, share revocation, quiz and review mistakes', async () => {
  const teacher = await register('notes-owner@campus.edu');
  const other = await register('notes-other@campus.edu');
  const { token } = teacher;
  const upload = new FormData();
  upload.append('files', new Blob(['Plant cells contain chloroplasts.']), 'lesson.txt');
  upload.append('files', new Blob(['The nucleus contains DNA.']), 'definitions.txt');
  const { summary } = await json('/notes/summarize', { method: 'POST', status: 201, token, body: upload });
  assert.match(summary.summaryText, /chloroplasts/);
  assert.match(summary.summaryText, /contains DNA/);
  await request('/notes/history/' + summary._id, { token: other.token, status: 404 });
  await request('/chats/' + summary.chatId, { token: other.token, status: 404 });
  const posted = await json('/chats/' + summary.chatId + '/message', { method: 'POST', token, body: { message: 'What does a chloroplast do?', requestId: 'capstone-question' } });
  assert.match(posted.chat.messages.at(-1).content, /Plant cells contain chloroplasts/);
  const scenario = await json('/notes/history/' + summary._id + '/scenarios', { method: 'POST', token });
  assert.equal(scenario.summary.scenarios[0].answer, 'Phototropism.');

  const publicPath = '/notes/public/' + summary._id;
  const sharing = '/notes/history/' + summary._id + '/share';
  await request(publicPath, { status: 404 });
  await request(sharing, { method: 'PUT', token, body: { shared: true } });
  const shared = (await json(publicPath)).summary;
  assert.equal(shared.content, undefined);
  assert.equal(shared.chatId, undefined);
  const download = await request(publicPath + '/pdf');
  assert.equal(download.headers.get('content-type'), 'application/pdf');
  const pdf = Buffer.from(await download.arrayBuffer());
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  const roundTrip = new FormData();
  roundTrip.append('files', new Blob([pdf]), 'summary.pdf');
  const parsed = await json('/notes/summarize', { method: 'POST', status: 201, token, body: roundTrip });
  assert.match(parsed.summary.summaryText, /chloroplasts/);
  await request(sharing, { method: 'PUT', token, body: { shared: false } });
  await request(publicPath, { status: 404 });
  await request(publicPath + '/pdf', { status: 404 });

  const generation = { method: 'POST', body: { summaryId: summary._id, numQuestions: 3 } };
  await request('/quiz/generate', { ...generation, token: other.token, status: 404 });
  const { quiz } = await json('/quiz/generate', { ...generation, token, status: 201 });
  assert.equal(quiz.questions[1].correctAnswer, undefined);
  const submitPath = '/quiz/' + quiz._id + '/submit';
  const submission = { method: 'PUT', token, body: { selectedAnswers: { 0: 0, 1: 1 }, score: 100 } };
  const submissions = await Promise.all([json(submitPath, submission), json(submitPath, submission)]);
  assert.deepEqual(submissions.map(({ quiz: result }) => result.score), [1, 1]);
  assert.equal((await json('/auth/profile', { token })).user.quizzesCompleted, 1);
  const queuePath = '/quiz/review?quizId=' + quiz._id;
  await request(queuePath, { token: other.token, status: 404 });
  const originalQueue = (await json(queuePath, { token })).review.items;
  assert.deepEqual(originalQueue.map(({ index }) => index), [1, 2]);
  assert.equal(originalQueue[0].summaryId, summary._id);
  assert.equal(originalQueue[0].correctAnswer, undefined);
  const retryPath = '/quiz/' + quiz._id + '/review/1';
  assert.deepEqual((await json(retryPath, { method: 'PUT', token, body: { answer: 1 } })).attempt, { resolved: false });
  await request(retryPath, { method: 'PUT', token: other.token, body: { answer: 0 }, status: 404 });
  assert.equal((await json(retryPath, { method: 'PUT', token, body: { answer: 0 } })).attempt.resolved, true);
  assert.deepEqual((await json(queuePath, { token })).review.items.map(({ index }) => index), [2]);
  assert.equal((await json('/quiz/' + quiz._id, { token })).quiz.score, 1);
});

test('roadmap progress persists across requests and concurrent checkbox updates', async () => {
  const { token } = await register('roadmap-owner@campus.edu');
  const other = await register('roadmap-other@campus.edu');
  const { roadmap } = await json('/roadmaps/generate', { method: 'POST', token, status: 201, body: { text: 'Plant science' } });
  assert.equal(roadmap.progress, 0);
  const path = '/roadmaps/' + roadmap._id;
  await request(path, { token: other.token, status: 404 });
  await Promise.all([1, 2].map((taskId) => request(path + '/task', {
    method: 'PUT', token, body: { moduleId: 1, taskId, completed: true },
  })));
  const persisted = (await json(path, { token })).roadmap;
  assert.equal(persisted.progress, 100);
  assert.equal(persisted.modules[0].completed, true);
});

test('review pagination returns every remaining question without duplicates', async () => {
  const { user, token } = await register('many-practice-questions@campus.edu');
  const questions = Array.from({ length: 10 }, (_, index) => ({
    id: index + 1, question: 'Question ' + index, options: ['A', 'B'], correctAnswer: 0, explanation: 'A.',
  }));
  await Quiz.create(Array.from({ length: 3 }, () => ({
    userId: user.id, title: 'Practice set', difficulty: 'Medium', completed: true,
    questions, selectedAnswers: { 0: 0 }, reviewedQuestions: [1, 2],
  })));
  const first = (await json('/quiz/review', { token })).review;
  assert.equal(first.items.length, 20);
  const second = (await json('/quiz/review?cursor=' + first.nextCursor, { token })).review;
  assert.equal(second.items.length, 1);
  assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.items, ...second.items].map(({ quizId, index }) => quizId + '-' + index)).size, 21);
});
