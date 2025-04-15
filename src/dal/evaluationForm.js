const ERROR_CODES = require('../constant/error-messages');
const pool = require('../utils/database');

class EvaulationFormDal {
  static async create(params) {
    await this.deleteIfExists(params.tag_id);
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user_evaluation_form" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async deleteIfExists(tag_id) {
    const query = `DELETE FROM "user_evaluation_form" WHERE "tag_id" = $1`;
    const response = await pool.query(query, [tag_id]);
    return response.rows[0];
  }
  static async getTagAndTagTagRel(id, user_id) {
      const baseQuery = `
      WITH RECURSIVE tag_hierarchy AS (
        SELECT t.id, t.title, t."type", ttr.parent_id
        FROM crna_tag t
        INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = t.id
        WHERE t.id = $1
        
        UNION ALL
        
        SELECT ct.id, ct.title, ct."type", ttr.parent_id
        FROM crna_tag ct
        INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = ct.id 
        INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
      )
      SELECT id,title,parent_id FROM tag_hierarchy
      WHERE "type" = 'question'
    `;

    const staticQuestionsQuery = `
      SELECT 
        t.id,
        t.title,
        t."type",
        ttr.parent_id
        FROM crna_tag_tag_rel ttr
          INNER JOIN crna_tag t ON t.id = ttr.tag_id
          WHERE ttr."type" = 'question' AND ttr.parent_id IS NULL;`;

    const [result, staticQuestionsResult, userEvaluationFormResult] =
      await Promise.all([
        pool.query(baseQuery, [id]),
        pool.query(staticQuestionsQuery),
        pool.query(`SELECT * FROM user_evaluation_form WHERE user_id = $1`, [
          user_id,
        ]),
      ]);

    if (result.rows.length === 0 && staticQuestionsResult.rows.length === 0) {
      return { notAnsweredQuestions: [], answeredQuestions: [], total: 0 };
    }
    const questions = result.rows;
    // Add static questions
    const staticQuestions = staticQuestionsResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      type: row.type,
    }));

    const allQuestions = [
      ...questions,
      ...staticQuestions.map((q) => ({
        id: q.id,
        title: q.title,
        parent_id: null,
      })),
    ];
    const { answeredQuestions, notAnsweredQuestions } =
      await this.categorizeQuestions(
        allQuestions,
        userEvaluationFormResult.rows,
      );

    return {
      notAnsweredQuestions,
      answeredQuestions,
      total: allQuestions.length,
    };
  }

  static async categorizeQuestions(questions, userAnswers) {
    const answeredQuestions = [];
    const notAnsweredQuestions = [];

    if (!userAnswers || userAnswers.length === 0) {
      return { answeredQuestions, notAnsweredQuestions: questions };
    }
    const answeredKeySet = new Set(
      userAnswers.map(
        (ans) => `${ans.topic_id}|${ans.level_id}|${ans.lesson_id}`,
      ),
    );
    for (const question of questions) {
      const key = `${question.topic_id}|${question.level_id}|${question.lesson_id}`;
      if (answeredKeySet.has(key)) {
        answeredQuestions.push(question);
      } else {
        notAnsweredQuestions.push(question);
      }
    }

    return { answeredQuestions, notAnsweredQuestions };
  }
}

module.exports = { EvaulationFormDal };
