const ERROR_CODES = require('../constant/error-messages');
const AanaService = require('../service/aana');
const pool = require('../utils/database');
const {
  getAanaSamplePayload,
  getFormOptions,
} = require('../utils/evaluationForm');
const { BaseTransactionDal } = require('./baseTransaction');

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

  static async createCrnaTag(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_tag" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';

    console.log(query, values);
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
        SELECT t.id, t.title, t."type", ttr.parent_id, t.format
        FROM crna_tag t
        INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = t.id
        WHERE t.id = $1
        
        UNION ALL
        
        SELECT ct.id, ct.title, ct."type", ttr.parent_id, ct.format 
        FROM crna_tag ct
        INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = ct.id 
        INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
      )
      SELECT id,title,parent_id, format FROM tag_hierarchy
      WHERE "type" = 'question'
    `;

    const staticQuestionsQuery = `
      SELECT 
        t.id,
        t.title,
        t."type",
        ttr.parent_id,
        t."format"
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

    const options = getFormOptions();

    if (result.rows.length === 0 && staticQuestionsResult.rows.length === 0) {
      return {
        notAnsweredQuestions: [],
        answeredQuestions: [],
        progress: 0,
        totalQuestions: 0,
        options,
      };
    }
    const questions = result.rows;
    // Add static questions
    const staticQuestions = staticQuestionsResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      format: row.format,
      parent_id: null,
    }));

    const allQuestions = [...questions, ...staticQuestions];
    const { answeredQuestions, notAnsweredQuestions } =
      await this.categorizeQuestions(
        allQuestions,
        userEvaluationFormResult.rows,
      );

    return {
      notAnsweredQuestions,
      answeredQuestions,
      totalQuestions: allQuestions.length,
      progress: (notAnsweredQuestions.length / allQuestions.length) * 100,
      options,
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

  static async submitQuestion({
    question_id,
    topic_id,
    lesson_id,
    level_id,
    user_id,
    is_last_question,
    feedback,
  }) {
    const client = await BaseTransactionDal.beginTransaction();
    try {
      const insertQuery = `
        INSERT INTO user_evaluation_form (user_id, question_id, topic_id, lesson_id, level_id, feedback)
        VALUES ($1, $2, $3, $4, $5, $6);
      `;
      await client.query(insertQuery, [
        user_id,
        question_id,
        topic_id,
        lesson_id,
        level_id,
        feedback,
      ]);

      const userTagQuery = `
        SELECT * FROM crna_user_tag 
        WHERE user_id = $1 AND (tag_id = $2 AND tag_type = 'level' OR tag_id = $3 AND tag_type = 'lesson');
      `;
      const tagRes = await client.query(userTagQuery, [
        user_id,
        level_id,
        lesson_id,
      ]);

      const tags = tagRes.rows;
      const levelTag = tags.find((tag) => tag.tag_type === 'level');
      const lessonTag = tags.find((tag) => tag.tag_type === 'lesson');

      const maxIdQuery = `SELECT MAX(id) FROM crna_user_tag`;
      const maxIdResult = await pool.query(maxIdQuery);
      const maxId = maxIdResult.rows[0].max;

      const createTagPayload = (tag_id, tag_type, id) => ({
        id,
        user_id,
        tag_id,
        tag_type,
        flawless: false,
        is_lesson_complete: false,
        user_answer_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
        aana_evaluation_form_response: null,
        aana_evaluation_form_status: null,
        evaluation_form_payload: null,
      });

      if (!levelTag || !lessonTag) {
        const insertPromises = [];
        if (!levelTag)
          insertPromises.push(
            this.createCrnaTag(createTagPayload(level_id, 'level', maxId + 1)),
          );
        if (!lessonTag)
          insertPromises.push(
            this.createCrnaTag(
              createTagPayload(lesson_id, 'lesson', maxId + 2),
            ),
          );
        await Promise.all(insertPromises);
      }

      const updateTag = async (tag, complete = false) => {
        await client.query(
          `UPDATE crna_user_tag 
           SET user_answer_count = user_answer_count + 1,
               is_lesson_complete = $1,
               updated_at = $2
           WHERE id = $3`,
          [complete, new Date(), tag.id],
        );
      };

      if (is_last_question) {
        const now = new Date();

        const mergeWithTimestamp = (existing = {}, newData = {}) => ({
          ...existing,
          [now.toISOString()]: newData,
        });

        const {
          aana_evaluation_form_response: existingResp,
          evaluation_form_payload: existingPayload,
        } = levelTag;

        const samplePayload = getAanaSamplePayload();
        const aanaSubmission = await AanaService.submitReport(samplePayload);

        const newAanaResp = mergeWithTimestamp(
          existingResp || {},
          aanaSubmission ?? {
            IsSubmissionSuccessful: false,
            Message:
              'Something went wrong while submitting the evaluation form. Please try again later.',
            IsSubmissionValid: false,
          },
        );

        const newPayload = mergeWithTimestamp(
          existingPayload || {},
          samplePayload,
        );

        const updatePayload = {
          aana_evaluation_form_response: newAanaResp,
          aana_evaluation_form_status: aanaSubmission?.IsSubmissionSuccessful
            ? 'success'
            : 'failed',
          evaluation_form_payload: newPayload,
        };

        const tagsToUpdate = [levelTag, lessonTag].filter(Boolean);

        await Promise.all(
          tagsToUpdate.map((tag) =>
            client.query(
              `UPDATE crna_user_tag
                 SET aana_evaluation_form_response = $1,
                     aana_evaluation_form_status = $2,
                     evaluation_form_payload = $3,
                     user_answer_count = user_answer_count + 1,
                    is_lesson_complete = $4,
                    submission_date = $5,
                     updated_at = $6
                 WHERE id = $7`,
              [
                updatePayload.aana_evaluation_form_response,
                updatePayload.aana_evaluation_form_status,
                updatePayload.evaluation_form_payload,
                is_last_question,
                now,
                now,
                tag.id,
              ],
            ),
          ),
        );
      } else {
        if (levelTag) await updateTag(levelTag, false);
        if (lessonTag) await updateTag(lessonTag, false);
      }

      await BaseTransactionDal.commitTransaction(client);
      return { success: true, message: 'Question submitted successfully' };
    } catch (err) {
      await BaseTransactionDal.rollbackTransaction(client);
      console.error('submitQuestion error:', err);
      throw err;
    } finally {
      if (client && !client._ending) {
        client.release();
      }
    }
  }
}

module.exports = { EvaulationFormDal };
