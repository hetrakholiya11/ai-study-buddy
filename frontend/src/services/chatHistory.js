export function chatStoragePrefix(accountId) {
  return 'studybuddy.chat.v1.' + encodeURIComponent(accountId) + ':';
}

function readConversation(key) {
  try {
    const chat = JSON.parse(localStorage.getItem(key));
    if (typeof chat?.id !== 'string' || !Number.isFinite(chat.updatedAt) ||
        !Array.isArray(chat.turns) || !chat.turns.length ||
        !chat.turns.every((turn) => typeof turn?.id === 'string' &&
          typeof turn.question === 'string' &&
          (turn.answer === null || (turn.answer?.role === 'assistant' && typeof turn.answer.content === 'string')))) {
      return null;
    }
    return chat;
  } catch {
    return null;
  }
}

export function loadBrowserChat(prefix, id) {
  const chat = readConversation(prefix + id);
  return chat?.id === id ? chat : null;
}

export function createChatId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
}

export function deleteBrowserChat(prefix, id) {
  localStorage.removeItem(prefix + id);
}

export function chatTitle(chat) {
  const question = chat?.turns[0].question.replace(/\s+/g, ' ').trim();
  if (!question) return 'New conversation';
  return question.length > 64 ? question.slice(0, 63).trimEnd() + '…' : question;
}

export function chatTranscript(chat) {
  return [
    'StudyBuddy chat — ' + chatTitle(chat),
    ...chat.turns.flatMap(({ question, answer }) => [
      'You:\n' + question,
      ...(answer ? ['StudyBuddy:\n' + answer.content] : []),
    ]),
  ].join('\n\n') + '\n';
}
