const { TagDal } = require('../dal/tag');
const pool = require('./database');

async function getSpacedRepetitionQuestions(user_id, limit) {
  try {
    const currentTime = Date.now();
    let userQuestionsBacklog = await fetchUserQuestions({
      user_id,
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
    
    const questions = await Promise.all(
      questionRecords.map(async (question) => {
        return await TagDal.getQuestionByQuestionId(question);
      }),
    );

    return questions.flat();
  } catch (error) {
    console.error('Error fetching questions:', error);
    throw error;
  }
}

async function fetchUserQuestions(params) {
  const {user_id, currentTime} = params;
  const query = `SELECT * FROM "user_questions_backlog" WHERE "user_id" = $1 AND "next_schedule_time_epoc" < $2`;
  const result = await pool.query(query, [user_id, currentTime]);
  if (result.rows.length === 0) return [];
  return result.rows;
}

const calculateScore = (question, currentTime) => {
  const daysSince = (time) => Math.floor((currentTime - time) / 86400000 / 10);
  return (
    question.wrong_count * 2 +
    daysSince(question.next_schedule_time_epoc) +
    daysSince(question.last_time_asked_epoc) -
    Math.floor(question.view_count / 2)
  );
};

// async function fetchUserQuestions(params) {
//   return [
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 31,
//       question_id: 31,
//       view_count: 50,
//       wrong_count: 3,
//       next_schedule_time_epoc: 1716595200,
//       last_time_asked_epoc: 1714003200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 32,
//       question_id: 32,
//       view_count: 55,
//       wrong_count: 7,
//       next_schedule_time_epoc: 1716336000,
//       last_time_asked_epoc: 1713744000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 33,
//       question_id: 33,
//       view_count: 33,
//       wrong_count: 12,
//       next_schedule_time_epoc: 1716163200,
//       last_time_asked_epoc: 1713571200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 34,
//       question_id: 34,
//       view_count: 43,
//       wrong_count: 7,
//       next_schedule_time_epoc: 1715990400,
//       last_time_asked_epoc: 1713398400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 35,
//       question_id: 35,
//       view_count: 57,
//       wrong_count: 13,
//       next_schedule_time_epoc: 1715817600,
//       last_time_asked_epoc: 1713225600,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 36,
//       question_id: 36,
//       view_count: 45,
//       wrong_count: 2,
//       next_schedule_time_epoc: 1715644800,
//       last_time_asked_epoc: 1713052800,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 37,
//       question_id: 37,
//       view_count: 21,
//       wrong_count: 0,
//       next_schedule_time_epoc: 1715472000,
//       last_time_asked_epoc: 1712880000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 38,
//       question_id: 38,
//       view_count: 67,
//       wrong_count: 7,
//       next_schedule_time_epoc: 1715212800,
//       last_time_asked_epoc: 1712620800,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 40,
//       question_id: 40,
//       view_count: 56,
//       wrong_count: 4,
//       next_schedule_time_epoc: 1714953600,
//       last_time_asked_epoc: 1712361600,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 41,
//       question_id: 41,
//       view_count: 23,
//       wrong_count: 1,
//       next_schedule_time_epoc: 1713916800,
//       last_time_asked_epoc: 1711238400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 42,
//       question_id: 42,
//       view_count: 34,
//       wrong_count: 3,
//       next_schedule_time_epoc: 1713744000,
//       last_time_asked_epoc: 1711065600,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 44,
//       question_id: 44,
//       view_count: 41,
//       wrong_count: 2,
//       next_schedule_time_epoc: 1713657600,
//       last_time_asked_epoc: 1710979200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 45,
//       question_id: 45,
//       view_count: 44,
//       wrong_count: 6,
//       next_schedule_time_epoc: 1713398400,
//       last_time_asked_epoc: 1710720000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 46,
//       question_id: 46,
//       view_count: 77,
//       wrong_count: 8,
//       next_schedule_time_epoc: 1713052800,
//       last_time_asked_epoc: 1710374400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 47,
//       question_id: 47,
//       view_count: 57,
//       wrong_count: 11,
//       next_schedule_time_epoc: 1712880000,
//       last_time_asked_epoc: 1710201600,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 49,
//       question_id: 49,
//       view_count: 87,
//       wrong_count: 3,
//       next_schedule_time_epoc: 1712620800,
//       last_time_asked_epoc: 1709942400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 50,
//       question_id: 50,
//       view_count: 34,
//       wrong_count: 22,
//       next_schedule_time_epoc: 1712188800,
//       last_time_asked_epoc: 1709510400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 51,
//       question_id: 51,
//       view_count: 54,
//       wrong_count: 5,
//       next_schedule_time_epoc: 1711584000,
//       last_time_asked_epoc: 1709078400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 52,
//       question_id: 52,
//       view_count: 59,
//       wrong_count: 8,
//       next_schedule_time_epoc: 1711324800,
//       last_time_asked_epoc: 1708819200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 53,
//       question_id: 53,
//       view_count: 22,
//       wrong_count: 4,
//       next_schedule_time_epoc: 1711238400,
//       last_time_asked_epoc: 1708732800,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 54,
//       question_id: 54,
//       view_count: 39,
//       wrong_count: 9,
//       next_schedule_time_epoc: 1711065600,
//       last_time_asked_epoc: 1708560000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 55,
//       question_id: 55,
//       view_count: 42,
//       wrong_count: 7,
//       next_schedule_time_epoc: 1710806400,
//       last_time_asked_epoc: 1708300800,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 56,
//       question_id: 56,
//       view_count: 47,
//       wrong_count: 3,
//       next_schedule_time_epoc: 1710720000,
//       last_time_asked_epoc: 1708214400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 60,
//       question_id: 60,
//       view_count: 50,
//       wrong_count: 7,
//       next_schedule_time_epoc: 1710633600,
//       last_time_asked_epoc: 1708128000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 61,
//       question_id: 61,
//       view_count: 27,
//       wrong_count: 2,
//       next_schedule_time_epoc: 1710288000,
//       last_time_asked_epoc: 1707782400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 62,
//       question_id: 62,
//       view_count: 36,
//       wrong_count: 1,
//       next_schedule_time_epoc: 1710201600,
//       last_time_asked_epoc: 1707696000,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 63,
//       question_id: 63,
//       view_count: 66,
//       wrong_count: 6,
//       next_schedule_time_epoc: 1710028800,
//       last_time_asked_epoc: 1707523200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 64,
//       question_id: 64,
//       view_count: 44,
//       wrong_count: 4,
//       next_schedule_time_epoc: 1709856000,
//       last_time_asked_epoc: 1707350400,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 65,
//       question_id: 65,
//       view_count: 33,
//       wrong_count: 3,
//       next_schedule_time_epoc: 1709596800,
//       last_time_asked_epoc: 1707091200,
//     },
//     {
//       user_id: 10,
//       question_type: 'M.C.Q',
//       response_status: 'correct',
//       id: 66,
//       question_id: 66,
//       view_count: 88,
//       wrong_count: 8,
//       next_schedule_time_epoc: 1709424000,
//       last_time_asked_epoc: 1706918400,
//     },
//   ];

// }

module.exports = { getSpacedRepetitionQuestions };
