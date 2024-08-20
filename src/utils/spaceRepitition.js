const { CONSTANTS } = require('../constant/constant');
const { TagDal } = require('../dal/tag');
const pool = require('./database');

async function fetchUserQuestions(params) {
  const { userId, currentTime } = params;
  const query = `SELECT * FROM "user_questions_backlog" WHERE "user_id" = $1 AND "next_schedule_time_epoc" < $2`;
  const result = await pool.query(query, [userId, currentTime]);
  if (result.rows.length === 0) return [];
  return result.rows;
}

const calculateScore = (question, currentTime) => {
  const daysSince = (time) => Math.floor((currentTime - time) / 86400000000 / 10);
  return (
    question.wrong_count * 2 +
    daysSince(question.next_schedule_time_epoc) +
    daysSince(question.last_time_asked_epoc) -
    Math.floor(question.view_count / 2)
  );
};

async function getSpacedRepetitionQuestions(userId, limit) {
  const currentTime = Date.now();
  const userQuestionsBacklog = await fetchUserQuestions({
    userId,
    currentTime,
  });

  const questionRecords = userQuestionsBacklog
    .map((question) => ({
      ...question,
      score: calculateScore(question, currentTime),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((obj) => ({ id: obj.question_id, type: obj.question_type }));

  let questions = await Promise.all(
    questionRecords.map(async (question) => {
      const response = await TagDal.getQuestionByQuestionId(question);
      return response;
    }),
  );
  questions = questions.filter((subArray) => subArray.length > 0);
  const spacedRepititionQuestions = questions.flat().map((question) => ({
    ...question,
    question_version: CONSTANTS.REVISED,
  }));
  return {
    spacedRepititionQuestions,
    length: questions.length,
  };
}

module.exports = { getSpacedRepetitionQuestions };
