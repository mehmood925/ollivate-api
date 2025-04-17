const ERROR_CODES = require('../constant/error-messages');
const AanaService = require('../service/aana');
const pool = require('../utils/database');
const {
  getAanaSamplePayload,
  getFormOptions,
} = require('../utils/evaluationForm');
const { BaseTransactionDal } = require('./baseTransaction');
const successMessages = require('../constant/success-messages');
const errorMessages = require('../constant/error-messages');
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

  static async submitEvaluationForm(user_id, level_id, lesson_id) {
    const client = await BaseTransactionDal.beginTransaction();

    try {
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

      if (!levelTag.is_lesson_complete) {
        throw new Error('Evaluation form questions are not completed.');
      }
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

      const aanaSubmissionStatus = aanaSubmission?.IsSubmissionSuccessful
        ? 'success'
        : 'failed';

      const aanaSubmissionMessage = aanaSubmission?.IsSubmissionSuccessful
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message;

      const tagsToUpdate = [levelTag, lessonTag].filter(Boolean);

      await Promise.all(
        tagsToUpdate.map((tag) =>
          client.query(
            `UPDATE crna_user_tag
                 SET aana_evaluation_form_response = $1,
                     aana_evaluation_form_status = $2,
                     evaluation_form_payload = $3,
                     updated_at = $4
                 WHERE id = $5`,
            [
              updatePayload.aana_evaluation_form_response,
              updatePayload.aana_evaluation_form_status,
              updatePayload.evaluation_form_payload,
              now,
              tag.id,
            ],
          ),
        ),
      );

      return {
        aanaSubmissionStatus,
        aanaSubmissionMessage,
      };
    } catch (error) {
      await BaseTransactionDal.rollbackTransaction(client);
      console.error('Evaluation form submission error:', error);
      throw error;
    } finally {
      if (client && !client._ending) {
        client.release();
      }
    }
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
  static async getTagAndTagTagRel(id, user_id, lesson_id) {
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

    const [
      result,
      staticQuestionsResult,
      userEvaluationFormResult,
      userTagResult,
    ] = await Promise.all([
      pool.query(baseQuery, [id]),
      pool.query(staticQuestionsQuery),
      pool.query(
        `SELECT * FROM user_evaluation_form WHERE user_id = $1 AND topic_id = $2`,
        [user_id, id],
      ),
      pool.query(
        `SELECT * FROM crna_user_tag WHERE user_id = $1 AND tag_id = $2`,
        [user_id, lesson_id],
      ),
    ]);

    const options = getFormOptions();
    const userTag = userTagResult.rows[0];
    const submissionDate = userTag?.submission_date;
    const isLessionCompleted = userTag?.is_lesson_complete;
    const aanaSubmissionStatus = isLessionCompleted
      ? userTag?.aana_evaluation_form_status
      : null;
    const aanaSubmissionMessage = isLessionCompleted
      ? userTag?.aana_evaluation_form_status === 'success'
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message
      : null;

    const daysRemaining = submissionDate
      ? await this.getRemainingDays(submissionDate)
      : null;
    if (result.rows.length === 0 && staticQuestionsResult.rows.length === 0) {
      return {
        notAnsweredQuestions: [],
        answeredQuestions: [],
        progress: 0,
        totalQuestions: 0,
        options,
        submissionDaysLeft: daysRemaining,
        aanaSubmissionStatus,
        aanaSubmissionMessage,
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
      progress: (answeredQuestions.length / allQuestions.length) * 100,
      options,
      submissionDaysLeft: daysRemaining,
      aanaSubmissionStatus,
      aanaSubmissionMessage,
    };
  }

  static async getRemainingDays(submissionDate) {
    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const TOTAL_DAYS = 30;
    const currentDate = new Date();
    const submissionDateObj = new Date(submissionDate);

    if (isNaN(new Date(submissionDate).getTime())) {
      return null;
    }

    const timeDifference = currentDate - submissionDateObj;
    const daysPassed = Math.floor(timeDifference / MS_PER_DAY);
    const daysRemaining = TOTAL_DAYS - daysPassed;

    return daysRemaining;
  }

  static async categorizeQuestions(questions, userAnswers) {
    const answeredQuestions = [];
    const notAnsweredQuestions = [];

    if (!userAnswers || userAnswers.length === 0) {
      return { answeredQuestions, notAnsweredQuestions: questions };
    }
    const answeredKeySet = new Set(
      userAnswers.map((ans) => `${ans.question_id}`),
    );
    for (const question of questions) {
      const key = `${question.id}`;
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
    isOnlyAanaSubmission,
  }) {
    const client = await BaseTransactionDal.beginTransaction();
    try {
      // first check if the user has already answered this question
      const checkQuery = `
      SELECT * FROM user_evaluation_form
      WHERE user_id = $1 AND question_id = $2 AND topic_id = $3 AND lesson_id = $4 AND level_id = $5;
      `;
      const checkRes = await client.query(checkQuery, [
        user_id,
        question_id,
        topic_id,
        lesson_id,
        level_id,
      ]);

      if (checkRes.rows.length > 0) {
        throw new Error('User has already answered this question');
      }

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

      if (levelTag && lessonTag && isOnlyAanaSubmission) {
        const submissionDate = levelTag?.submission_date;
        const isLessionCompleted = levelTag?.is_lesson_complete;
        const daysRemaining = await this.getRemainingDays(submissionDate);
        if (daysRemaining <= 0) {
          throw new Error(`Evaluation form submission deadline has passed.`);
        }
        if (!isLessionCompleted) {
          throw new Error(`Lesson is not completed`);
        }
        const { updatePayload, aanaMessage, aanaStatus } =
          await this.submitFormToAana(levelTag);
        const tagsToUpdate = [levelTag, lessonTag].filter(Boolean);

        await Promise.all(
          tagsToUpdate.map((tag) =>
            client.query(
              `UPDATE crna_user_tag
                     SET aana_evaluation_form_response = $1,
                         aana_evaluation_form_status = $2,
                         evaluation_form_payload = $3,
                         updated_at = $4
                     WHERE id = $5`,
              [
                updatePayload.aana_evaluation_form_response,
                aanaStatus,
                updatePayload.evaluation_form_payload,
                new Date(),
                tag.id,
              ],
            ),
          ),
        );
        return { success: true, aanaMessage, aanaStatus };
      }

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

      const createTagPayload = (tag_id, tag_type, id) => ({
        id,
        user_id,
        tag_id,
        tag_type,
        flawless: false,
        is_lesson_complete: false,
        user_answer_count: 1,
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
      let aanaSubmissionStatus = 'success';
      let aanaSubmissionMessage =
        successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message;
      if (is_last_question && levelTag) {
        const { updatePayload, aanaMessage, aanaStatus } =
          await this.submitFormToAana(levelTag);

        aanaSubmissionMessage = aanaMessage;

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
                aanaStatus,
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
      return {
        success: true,
        message: 'Question submitted successfully',
        ...(is_last_question
          ? { aanaSubmissionMessage, aanaSubmissionStatus }
          : { aanaSubmissionMessage: null, aanaSubmissionStatus: null }),
      };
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

  static async submitFormToAana(levelTag) {
    try {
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

      const aanaStatus = aanaSubmission?.IsSubmissionSuccessful
        ? 'success'
        : 'failed';

      const updatePayload = {
        aana_evaluation_form_response: newAanaResp,
        evaluation_form_payload: newPayload,
      };

      const aanaSubmissionMessage = aanaSubmission?.IsSubmissionSuccessful
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message;

      return {
        updatePayload,
        aanaMessage:aanaSubmissionMessage,
        aanaStatus: aanaStatus,
      };
    } catch (error) {
      console.error('Error submitting form to Aana:', error);
      throw error;
    }
  }
}

module.exports = { EvaulationFormDal };
