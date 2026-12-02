import Quiz from '../models/Quiz.js';
import Summary from '../models/Summary.js';
import { fail, ownerFilter, requireItem, studyRoute } from '../utils/studyRequest.js';

const cursorPattern = /^([0-9a-f]{24})-(\d{1,3})$/i;
const batchSize = 20;

function originalAnswer(quiz, index) {
  return quiz.selectedAnswers instanceof Map ? quiz.selectedAnswers.get(String(index)) : quiz.selectedAnswers?.[index];
}

export const getReviewQueue = studyRoute(async (req, res) => {
  const { cursor, quizId } = req.query;
  const parsed = typeof cursor === 'string' ? cursor.match(cursorPattern) : null;
  if (cursor !== undefined && !parsed) fail(400, 'This review page is invalid.');
  const filter = quizId === undefined ? { userId: req.user.id } : ownerFilter(req, quizId);
  if (quizId !== undefined && !await Quiz.exists({ ...filter, completed: true })) fail(404, 'Completed quiz not found.');
  const query = parsed ? { $and: [filter, { _id: { $lte: parsed[1] } }] } : filter;
  const quizzes = Quiz.find({ ...query, completed: true })
    .select('title sourceSummaryId questions selectedAnswers reviewedQuestions').sort({ _id: -1 }).lean().cursor();

  const items = [];
  try {
    for await (const quiz of quizzes) {
      const id = quiz._id.toString();
      const start = parsed && id === parsed[1].toLowerCase() ? Number(parsed[2]) + 1 : 0;
      const reviewed = new Set(quiz.reviewedQuestions ?? []);
      for (let index = start; index < quiz.questions.length; index += 1) {
        const { question, options, correctAnswer } = quiz.questions[index];
        if (reviewed.has(index) || originalAnswer(quiz, index) === correctAnswer) continue;
        items.push({ quizId: id, title: quiz.title, question, options, index, summaryId: quiz.sourceSummaryId });
        if (items.length > batchSize) break;
      }
      if (items.length > batchSize) break;
    }
  } finally {
    await quizzes.close();
  }
  const hasMore = items.length > batchSize;
  const page = items.slice(0, batchSize);
  const ids = [...new Set(page.flatMap(({ summaryId }) => summaryId ? [summaryId.toString()] : []))];
  const summaries = ids.length ? await Summary.find({ _id: { $in: ids }, userId: req.user.id }).select('_id').lean() : [];
  const allowed = new Set(summaries.map(({ _id }) => _id.toString()));
  const last = page.at(-1);
  res.json({
    success: true,
    review: {
      items: page.map((item) => ({ ...item, summaryId: allowed.has(item.summaryId?.toString()) ? item.summaryId : null })),
      nextCursor: hasMore ? last.quizId + '-' + last.index : null,
    },
  });
});

export const retryQuestion = studyRoute(async (req, res) => {
  if (!/^\d{1,3}$/.test(req.params.index)) fail(404, 'Review question not found.');
  const index = Number(req.params.index);
  const { answer } = req.body;
  const filter = { ...ownerFilter(req), completed: true };
  const quiz = requireItem(await Quiz.findOne(filter), 'Completed quiz not found.');
  const question = quiz.questions[index];
  if (!question || originalAnswer(quiz, index) === question.correctAnswer) fail(404, 'Review question not found.');
  if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) fail(400, 'Choose a valid answer.');
  const previouslyReviewed = quiz.reviewedQuestions?.includes(index);
  if (previouslyReviewed || answer === question.correctAnswer) {
    if (!previouslyReviewed) {
      requireItem(await Quiz.findOneAndUpdate(filter, { $addToSet: { reviewedQuestions: index } }), 'Completed quiz not found.');
    }
    return res.json({ success: true, attempt: { resolved: true, explanation: question.explanation } });
  }
  res.json({ success: true, attempt: { resolved: false } });
});
