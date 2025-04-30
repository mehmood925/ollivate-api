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
const { CONSTANTS } = require('../constant/constant');
const { CrnaTagDal } = require('./crnaTag');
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
  static async getEvaluationFormProgress(id, user_id, lesson_id) {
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
    let submissionDate = null;
    const topicData = await CrnaTagDal.getDirectDescendents(id, user_id);
    const levelsIds = topicData.map(item => item.id);
    const lessonsList = await Promise.all(
      levelsIds.map(levelId => CrnaTagDal.getDirectDescendents(levelId, user_id))
    );
    const lessonWithSubmission = lessonsList.find(
      ([lesson]) => lesson?.submission_date
    );
    if (lessonWithSubmission) {
      submissionDate = lessonWithSubmission[0].submission_date;
    }

    const [
      staticQuestionsResult,
      userEvaluationFormResult,
      userTagResult,
    ] = await Promise.all([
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
    const isLessonCompleted = userEvaluationFormResult.rows.length >= 12
    const aanaSubmissionStatus = isLessonCompleted
      ? userTag?.aana_evaluation_form_status
      : null;
    const aanaSubmissionMessage = isLessonCompleted
      ? userTag?.aana_evaluation_form_status === 'success'
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message
      : null;

    const daysRemaining = submissionDate
      ? await this.getRemainingDays(submissionDate)
      : null;

    if (submissionDate && daysRemaining <= 0) {
      throw new Error(ERROR_CODES.CE_REDEMPTION_EXPIRED.message);
    }
    if (staticQuestionsResult.rows.length === 0) {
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

    const questions = staticQuestionsResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      format: row.format,
      parent_id: null,
    }));

    const { answeredQuestions, notAnsweredQuestions } =
      await this.categorizeQuestions(
        questions,
        userEvaluationFormResult.rows,
      );

    return {
      notAnsweredQuestions,
      answeredQuestions,
      totalQuestions: questions.length,
      progress: (answeredQuestions.length / questions.length) * 100,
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

      // Validate submission period
      const { submissionDate, daysRemaining, levelTag, lessonTag, isLessionCompleted, submissionStatus } =
        await this.validateAndGetTags(client, user_id, level_id, lesson_id);
      if (submissionStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
        throw new Error(ERROR_CODES.CE_REDEMPTION_ALREADY_REDEEMED.message);
      }
      if (submissionDate && daysRemaining <= 0) {
        throw new Error(ERROR_CODES.CE_REDEMPTION_EXPIRED.message);
      }

      // Check if question already answered
      await this.checkQuestionNotAnswered(
        client,
        user_id,
        question_id,
        topic_id,
        lesson_id,
        level_id,
        isOnlyAanaSubmission
      );

      const { userCreditsValue, topicCreditsValue, userCeCoinsValue } =
        await this.getUserAndTopicCredits(client, user_id, topic_id);

      if ((isOnlyAanaSubmission || is_last_question) && userCeCoinsValue < 1) {
        throw new Error(ERROR_CODES.CE_INSUFFICIENT_COINS.message);
      }
      if (isOnlyAanaSubmission) {
        return await this.handleAanaOnlySubmission(
          client,
          levelTag,
          lessonTag,
          isLessionCompleted,
          daysRemaining,
          user_id,
          topic_id
        );
      }

      // Insert question answer
      await this.insertQuestionAnswer(
        client,
        user_id,
        question_id,
        topic_id,
        lesson_id,
        level_id,
        feedback
      );


      // Create or update tags
      await this.createOrUpdateTags(
        levelTag,
        lessonTag,
        user_id,
        level_id,
        lesson_id
      );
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
      let aanaSubmissionStatus = CONSTANTS.AANA_STATUSES.SUCCESS;
      let aanaSubmissionMessage =
        successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message;
      if (is_last_question && levelTag) {
        const { updatePayload, aanaMessage, aanaStatus } =
          await this.submitFormToAana(levelTag, topicCreditsValue);

        if (aanaStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
          await this.updateUserCredits(client, user_id, userCreditsValue, topicCreditsValue);
        }
        aanaSubmissionStatus = aanaStatus;
        aanaSubmissionMessage = aanaMessage;

        const tagsToUpdate = [levelTag, lessonTag].filter(Boolean);

        await this.updateTagsWithAanaResponseAndCompletion(
          client,
          tagsToUpdate,
          updatePayload,
          aanaStatus,
          is_last_question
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

  static async submitFormToAana(levelTag, topicCreditsValue) {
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

      const samplePayload = getAanaSamplePayload(topicCreditsValue);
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
        ? CONSTANTS.AANA_STATUSES.SUCCESS
        : CONSTANTS.AANA_STATUSES.FAILED;

      const updatePayload = {
        aana_evaluation_form_response: newAanaResp,
        evaluation_form_payload: newPayload,
      };

      const aanaSubmissionMessage = aanaSubmission?.IsSubmissionSuccessful
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message;

      return {
        updatePayload,
        aanaMessage: aanaSubmissionMessage,
        aanaStatus: aanaStatus,
      };
    } catch (error) {
      console.error('Error submitting form to Aana:', error);
      throw error;
    }
  }

  static async insertQuestionAnswer(client, user_id, question_id, topic_id, lesson_id, level_id, feedback) {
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
  }

  static async updateUserCredits(client, user_id, userCreditsValue, topicCreditsValue) {
    await client.query(
        `UPDATE public."user"
         SET ce_coins = ce_coins - 1,
             ce_credits = $1,
             updated_at = $2
         WHERE id = $3`,
        [userCreditsValue + topicCreditsValue, new Date(), user_id],
      );
  }


  static async getUserAndTopicCredits(client, user_id, topic_id) {
    const userDetailsQuery = `
      Select ce_credits, ce_coins From public.user 
      WHERE id = $1;
    `;

    const topicQuery = `
      SELECT ce_credits FROM crna_tag
      WHERE id = $1
    `;

    const [userCredits, topicCredits] = await Promise.all([
      client.query(userDetailsQuery, [user_id]),
      client.query(topicQuery, [topic_id]),
    ]);

    return {
      topicCreditsValue: topicCredits.rows[0]?.ce_credits ?? 1,
      userCreditsValue: userCredits.rows[0]?.ce_credits ?? 0,
      userCeCoinsValue: userCredits.rows[0]?.ce_coins ?? 0,
    };
  }

  static async checkQuestionNotAnswered(client, user_id, question_id, topic_id, lesson_id, level_id, isOnlyAanaSubmission) {
    const checkQuery = `
      SELECT * FROM user_evaluation_form
      WHERE user_id = $1 AND question_id = $2 AND topic_id = $3 AND lesson_id = $4 AND level_id = $5;
    `;

    const checkFormCompletionQuery = `
    SELECT * FROM user_evaluation_form
    WHERE user_id = $1 AND topic_id = $2 AND lesson_id = $3 AND level_id = $4;
    `;
    const checkFormCompletionRes = await client.query(checkFormCompletionQuery, [
      user_id,
      topic_id,
      lesson_id,
      level_id,
    ]);

    if (checkFormCompletionRes.rows.length >= 12 && !isOnlyAanaSubmission) {
      throw new Error('User has already completed the form');
    }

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
  }

  static async createOrUpdateTags(levelTag, lessonTag, user_id, level_id, lesson_id) {
    if (!levelTag || !lessonTag) {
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
        user_answer_count: 1,
        created_at: new Date(),
        updated_at: new Date(),
        aana_evaluation_form_response: null,
        aana_evaluation_form_status: null,
        evaluation_form_payload: null,
      });

      let currentId = maxId + 1;

      const insertPromises = [];
      if (!levelTag) {
        insertPromises.push(
          this.createCrnaTag(createTagPayload(level_id, 'level', currentId)),
        );
        currentId++;
      }

      if (!lessonTag)
        insertPromises.push(
          this.createCrnaTag(
            createTagPayload(lesson_id, 'lesson', currentId),
          ),
        );
      await Promise.all(insertPromises);
    }
  }

  static async validateAndGetTags(client, user_id, level_id, lesson_id) {
    const userTagQuery = `
      SELECT * FROM crna_user_tag 
      WHERE user_id = $1 AND (tag_id = $2 AND tag_type = 'level' OR tag_id = $3 AND tag_type = 'lesson');
    `;
    const tagRes = await client.query(userTagQuery, [user_id, level_id, lesson_id]);

    const tags = tagRes.rows;
    const levelTag = tags.find((tag) => tag.tag_type === 'level');
    const lessonTag = tags.find((tag) => tag.tag_type === 'lesson');

    const submissionDate = levelTag?.submission_date || lessonTag?.submission_date;
    const isLessionCompleted = levelTag?.is_lesson_complete;
    const daysRemaining = await this.getRemainingDays(submissionDate);
    const submissionStatus = levelTag?.aana_evaluation_form_status || lessonTag?.aana_evaluation_form_status;

    return { submissionDate, daysRemaining, levelTag, lessonTag, isLessionCompleted, submissionStatus };
  }

  static async updateTagsWithAanaResponse(client, tags, updatePayload, aanaStatus) {
    await Promise.all(
      tags.map((tag) =>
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
  }

  static async updateTagsWithAanaResponseAndCompletion(client, tags, updatePayload, aanaStatus, isComplete) {
    await Promise.all(
      tags.map((tag) =>
        client.query(
          `UPDATE crna_user_tag
           SET aana_evaluation_form_response = $1,
               aana_evaluation_form_status = $2,
               evaluation_form_payload = $3,
               user_answer_count = user_answer_count + 1,
               is_lesson_complete = $4,
               updated_at = $5
           WHERE id = $6`,
          [
            updatePayload.aana_evaluation_form_response,
            aanaStatus,
            updatePayload.evaluation_form_payload,
            isComplete,
            new Date(),
            tag.id,
          ],
        ),
      ),
    );
  }

  static async handleAanaOnlySubmission(client, levelTag, lessonTag, isLessionCompleted, daysRemaining, user_id, topic_id) {
    if (!levelTag || !lessonTag) {
      throw new Error('Level or Lesson tag does not exist');
    }

    if (daysRemaining <= 0) {
      throw new Error(ERROR_CODES.CE_REDEMPTION_EXPIRED.message);
    }

    if (!isLessionCompleted) {
      throw new Error(`Lesson is not completed`);
    }

    // Get user and topic credits
    const { userCreditsValue, topicCreditsValue } =
      await this.getUserAndTopicCredits(client, user_id, topic_id);

    const { updatePayload, aanaMessage, aanaStatus } =
      await this.submitFormToAana(levelTag, topicCreditsValue);

    if (aanaStatus === 'success') {
      await this.updateUserCredits(client, user_id, userCreditsValue, topicCreditsValue);
    }

    await this.updateTagsWithAanaResponse(
      client,
      [levelTag, lessonTag].filter(Boolean),
      updatePayload,
      aanaStatus
    );
    await BaseTransactionDal.commitTransaction(client);
    return { success: true, aanaMessage, aanaStatus };
  }

}

module.exports = { EvaulationFormDal };
