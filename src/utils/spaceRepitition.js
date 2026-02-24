const { CONSTANTS } = require('../constant/constant');
const { TagDal } = require('../dal/tag');
const pool = require('./database');

async function fetchUserQuestions(params) {
  const { userId, currentTime, spacedRepititionLimit } = params;
  const query = `SELECT 
      uqb.* , 
      (
          (3 * uqb."wrong_count") + 
          (2 * FLOOR(($2 - uqb."next_schedule_time_epoc") / 86400000)) + 
          (1 * FLOOR(($2 - uqb."last_time_asked_epoc") / 86400000)) - 
          (0.5 * uqb."view_count")
      ) AS score
    FROM 
      "user_questions_backlog" uqb
    WHERE 
      uqb."user_id" = $1 
      AND uqb."next_schedule_time_epoc" < $2
    ORDER BY 
      score DESC
    LIMIT $3;`

  // const query = `SELECT * FROM "user_questions_backlog" uqb
  //   INNER JOIN "tag_tag_rel" ttr on (uqb.question_id = ttr.tag_id) 
  //   WHERE uqb."user_id" = $1 AND 
  //   uqb."next_schedule_time_epoc" < $2`;
  //  AND 
    // ttr."tag_search_index" ILIKE '%' || $3 || '%'`;
  const result = await pool.query(query, [userId, currentTime, spacedRepititionLimit]);
  if (result.rows.length === 0) return [];
  return result.rows;
}

const calculateScore = (question, currentTime) => {
  const daysSince = (time) =>
    Math.floor((currentTime - time) / 86400000);
  return (
    question.wrong_count * 3 +
    daysSince(question.next_schedule_time_epoc) * 2 +
    daysSince(question.last_time_asked_epoc) -
    Math.floor(question.view_count / 2)
  );
};

async function getTodaySpacedRepetitionCount(userId) {
  const currentTime = Date.now();
  const query = `
    SELECT COUNT(*) AS total_count
    FROM "user_questions_backlog" uqb
    WHERE 
      uqb."user_id" = $1 
      AND uqb."next_schedule_time_epoc" <= $2;
  `;
  const result = await pool.query(query, [userId, currentTime]);
  return parseInt(result.rows[0]?.total_count || 0, 10);
}

async function getSpacedRepetitionQuestions(params) {
  const { userId, spacedRepititionLimit } = params;
  const currentTime = Date.now();
  const userQuestionsBacklog = await fetchUserQuestions({
    userId,
    currentTime,
    spacedRepititionLimit,
  });

  const questionRecords = userQuestionsBacklog
    // .map((question) => ({
    //   ...question,
    //   score: calculateScore(question, currentTime),
    // }))
    // .sort((a, b) => b.score - a.score)
    // .slice(0, spacedRepititionLimit)
    // .map((obj) => ({ id: obj.question_id, type: obj.question_type }));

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
  const totalCount = await getTodaySpacedRepetitionCount(userId);
  return {
    spacedRepititionQuestions,
    length: questions.length,
    totalCount,
  };
}

module.exports = { getSpacedRepetitionQuestions, getTodaySpacedRepetitionCount };
