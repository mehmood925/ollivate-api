const ERROR_CODES = require('../constant/error-messages');
const AanaService = require('../service/aana');
const pool = require('../utils/database');
const {
  getAanaSamplePayload,
  getFormOptions,
  getRemainingDays,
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
  static async getEvaluationFormProgress(id, user_id) {
    const topicQuery = `SELECT id FROM crna_tag WHERE id = $1 AND type = 'topic'`;
    const staticQuestionsQuery = `
    SELECT t.id, t.title, t.type, t.format
    FROM crna_tag_tag_rel ttr
    INNER JOIN crna_tag t ON t.id = ttr.tag_id
    WHERE ttr.type = 'question' AND ttr.parent_id IS NULL;
  `;

    // Validate topic ID
    const { rows: topicRows } = await pool.query(topicQuery, [id]);
    if (topicRows.length === 0) { throw new Error(errorMessages.INVALID_DATA.message); }

    const [
      staticQuestionsResult,
      userEvaluationFormResult,
      topicTagResult,
    ] = await Promise.all([
      pool.query(staticQuestionsQuery),
      pool.query(
        `SELECT * FROM user_evaluation_form WHERE user_id = $1 AND topic_id = $2`,
        [user_id, id],
      ),
      pool.query(
        `SELECT * FROM crna_user_tag WHERE user_id = $1 AND tag_id = $2`,
        [user_id, id],
      ),
    ]);

    const options = getFormOptions();
    const topicTag = topicTagResult.rows[0];
    const isLessonCompleted = userEvaluationFormResult.rows.length >= 12
    const aanaSubmissionStatus = isLessonCompleted
      ? topicTag?.aana_evaluation_form_status
      : null;
    const aanaSubmissionMessage = isLessonCompleted
      ? topicTag?.aana_evaluation_form_status === 'success'
        ? successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message
        : errorMessages.INVALID_CREDIT_SUBMISSION_DATA.message
      : null;
    const submissionDate = topicTag?.submission_date;
    const daysRemaining = submissionDate
      ? getRemainingDays(submissionDate)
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

  static async categorizeQuestions(questions, userAnswers) {
    const answeredQuestions = [];
    const notAnsweredQuestions = [];

    if (!userAnswers || userAnswers.length === 0) {
      return {
        answeredQuestions,
        notAnsweredQuestions: questions.sort((a, b) => a.id - b.id),
      };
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
  
    // Sort both arrays by id (ascending)
    answeredQuestions.sort((a, b) => a.id - b.id);
    notAnsweredQuestions.sort((a, b) => a.id - b.id);
  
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

      const isCeSubmission = isOnlyAanaSubmission || is_last_question
      if(question_id) {
        await this.validateQuestion(client, question_id);
      }
      const { userCreditsValue, topicCreditsValue, userCeCoinsValue, aanaId, aanaStatus, lessonId, levelId } =
        await this.getUserAndTopicDetails(client, user_id, topic_id, level_id, lesson_id);

      if (isCeSubmission && userCeCoinsValue < 1) {
        throw new Error(ERROR_CODES.CE_INSUFFICIENT_COINS.message);
      }

      if (aanaStatus === CONSTANTS.AANA_USER_STATUSES.UNVERIFIED || !aanaStatus || !aanaId) {
        throw new Error(ERROR_CODES.AANA_STATUS_UNVERIFIRED.message);
      }

      if (!lesson_id || !level_id) {
        lesson_id = lessonId
        level_id = levelId
      }

      // const { submissionDate, daysRemaining, levelTag, lessonTag, submissionStatus} =
      const { submissionDate, daysRemaining, submissionStatus, topicTag, lessonTag, levelTag} =
        await this.validateAndGetTags(client, user_id , topic_id, level_id, lesson_id);
        
      if (submissionStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
        throw new Error(ERROR_CODES.CE_REDEMPTION_ALREADY_REDEEMED.message);
      }
      if (submissionDate && daysRemaining <= 0) {
        throw new Error(ERROR_CODES.CE_REDEMPTION_EXPIRED.message);
      }

      const validationResult = await this.validateQuestionSubmission(
        client,
        user_id,
        question_id,
        topic_id,
        lesson_id,
        level_id,
        isOnlyAanaSubmission
      );

      if (!validationResult.isValid) {
        throw new Error(validationResult?.error);
      }

      if (isOnlyAanaSubmission) {

        const aanaSubmission = await this.handleAanaOnlySubmission(
          client,
          user_id,
          topic_id,
          topicTag,
          userCreditsValue,
          topicCreditsValue,
          aanaId
        );
        await BaseTransactionDal.commitTransaction(client);
        return aanaSubmission;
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


      // // Create or update tags
      await this.createOrUpdateTags(
        user_id,
        lesson_id,
        level_id,
        lessonTag,
        levelTag
      );

      const updateTag = async (lessonId, levelId) => {
        await client.query(
          `UPDATE crna_user_tag 
           SET user_answer_count = user_answer_count + 1,
               updated_at = $1
           WHERE tag_id = ANY($2::int[])`,
          [new Date(), [lessonId, levelId]]
        );
      };

      let aanaSubmissionStatus = CONSTANTS.AANA_STATUSES.SUCCESS;
      let aanaSubmissionMessage =
        successMessages.CREDIT_SUBMITTED_SUCCESSFULLY.message;

        // this logic
      if (is_last_question && topicTag) {
        
        const { updatePayload, aanaMessage, aanaStatus } =
          await this.submitFormToAana(client, topicCreditsValue, topic_id, aanaId, topicTag);

        if (aanaStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
          await this.updateUserCredits(client, user_id, userCreditsValue, topicCreditsValue);
        }
        aanaSubmissionStatus = aanaStatus;
        aanaSubmissionMessage = aanaMessage;

        // const tagsToUpdate = [].filter(Boolean);

        await this.updateTagsWithAanaResponseAndCompletion(
          client,
          // tagsToUpdate,
          topic_id,
          updatePayload,
          aanaStatus,
          is_last_question,
          [lesson_id,level_id],
          user_id
        );
        
      } 
      else {
        if (lessonTag && levelTag) await updateTag(lesson_id, level_id, false);
      }

      await BaseTransactionDal.commitTransaction(client);
      return {
        success: is_last_question ? aanaSubmissionStatus === CONSTANTS.AANA_STATUSES.SUCCESS : true,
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

  static async submitFormToAana(client,topicCreditsValue, topic_id, aanaId, topicTag) {
    try {
      const now = new Date();

      const mergeWithTimestamp = (existing = {}, newData = {}) => ({
        ...existing,
        [now.toISOString()]: newData,
      });

      const {
        aana_evaluation_form_response: existingResp,
        evaluation_form_payload: existingPayload,
      } = topicTag;

      const dateEarned = this.findOldestDate(existingPayload)
      const aanaDetails = await this.getAanaDetails(client, topic_id);
      const payload = {
        "aanaMemberID": aanaId,
        "aanaCourseID": aanaDetails.course_id,
        "aanaClassID": aanaDetails.class_id,
        "beginDate": new Date(aanaDetails.course_start_date).toLocaleDateString('en-CA'),
        "dateEarned": dateEarned,
        "ceCreditsEarned": topicCreditsValue,
        "apRecordID": aanaDetails.ap_record_id,
      }
      // const aanaSubmission = await AanaService.submitReport(payload);
      let aanaSubmission = {};
        aanaSubmission['IsSubmissionSuccessful'] = true;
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
        payload,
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


  static async getUserAndTopicDetails(client, user_id, topic_id, level_id, lesson_id) {
    const userDetailsQuery = `
      SELECT ce_credits, aana_id, aana_status, ce_coins 
      FROM public.user 
      WHERE id = $1;
    `;

    const topicQuery = `
    WITH RECURSIVE tag_hierarchy AS (
    SELECT t.id, t.title, t.type, ttr.parent_id, t.format, t.ce_credits
    FROM crna_tag t
    INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = t.id
    WHERE t.id = $1

    UNION ALL

    SELECT ct.id, ct.title, ct.type, ttr.parent_id, ct.format, ct.ce_credits
    FROM crna_tag ct
    INNER JOIN crna_tag_tag_rel ttr ON ttr.tag_id = ct.id
    INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
    )
    SELECT id, title, type, parent_id, ce_credits
    FROM tag_hierarchy
    WHERE type IN ('feedback-lesson', 'topic');
`;


    const [userResult, topicResult] = await Promise.all([
      client.query(userDetailsQuery, [user_id]),
      client.query(topicQuery, [topic_id]),
    ]);
  
    const user = userResult.rows[0] || {};
    const topic = topicResult.rows.find(t => t.id === topic_id && t.type === CONSTANTS.TOPIC);
    const lesson = topicResult.rows.find(t => t.type === CONSTANTS.FEEDBACK_LESSON);

    if (
      !user || 
      !topic || 
      !lesson || 
      (lesson_id != null && lesson.id !== lesson_id) || 
      (level_id != null && lesson.parent_id !== level_id)
    ) {
      throw new Error(ERROR_CODES.INVALID_DATA.message);
    }    

    const levelId = lesson ? lesson.parent_id : null;
    const lessonId = lesson ? lesson.id : null;

    return {
      topicCreditsValue: topic?.ce_credits ?? 1,
      userCreditsValue: user.ce_credits ?? 0,
      userCeCoinsValue: user.ce_coins ?? 0,
      aanaId: user.aana_id ?? null,
      aanaStatus: user.aana_status ?? null,
      levelId,
      lessonId,
    };
  }
  

  static async validateQuestionSubmission(client, user_id, question_id, topic_id, lesson_id, level_id, isOnlyAanaSubmission) {
    const checkQuery = `
      SELECT * FROM user_evaluation_form
      WHERE user_id = $1 AND question_id = $2 AND topic_id = $3 AND lesson_id = $4 AND level_id = $5;
    `;

    const checkFormCompletionQuery = `
      SELECT COUNT(*) FROM user_evaluation_form
      WHERE user_id = $1 AND topic_id = $2 AND lesson_id = $3 AND level_id = $4;
    `;

    const formCompletionRes = await client.query(checkFormCompletionQuery, [
      user_id,
      topic_id,
      lesson_id,
      level_id,
    ]);

    const answeredCount = parseInt(formCompletionRes.rows[0].count, 10);

    if (answeredCount >= 12 && !isOnlyAanaSubmission) {
      return { isValid: false, error: ERROR_CODES.EVALUATION_FORM_ALREADY_COMPLETED.message };
    }

    const questionRes = await client.query(checkQuery, [
      user_id,
      question_id,
      topic_id,
      lesson_id,
      level_id,
    ]);

    if (questionRes.rows.length > 0) {
      return { isValid: false, error: ERROR_CODES.QUESTION_ALREADY_SUBMITTED.message };
    }

    return { isValid: true };
  }


  static async createOrUpdateTags(user_id, lesson_id, level_id, lessonTag, levelTag) {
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

      if (!lessonTag) {
        insertPromises.push(
          this.createCrnaTag(
            createTagPayload(lesson_id, 'feedback-lesson', currentId),
          ),
        );
      }

      await Promise.all(insertPromises);
  }

  static async validateAndGetTags(client, user_id, topic_id, level_id, lesson_id) {
    // const userTagQuery = `
    //   SELECT * FROM crna_user_tag 
    //   WHERE user_id = $1 AND tag_id = $2 AND tag_type = 'topic';
    // `
    const userTagQuery = `
      SELECT * FROM crna_user_tag 
      WHERE user_id = $1 AND (tag_id = $3 AND tag_type = 'level' OR tag_id = $4 AND tag_type = 'feedback-lesson' 
      OR tag_id = $2 AND tag_type = 'topic');
    `;

    const tagRes = await client.query(userTagQuery, [user_id, topic_id, level_id, lesson_id]);
    const tags = tagRes.rows;
    const levelTag = tags.find((tag) => tag.tag_type === 'level');
    const lessonTag = tags.find((tag) => tag.tag_type === 'feedback-lesson');
    const topicTag = tags.find((tag) => tag.tag_type === 'topic');

    // const topicTag = tagRes.rows[0];

    //const topicTag = tags.find((tag) => tag.tag_type === 'topic');
    const submissionDate = topicTag?.submission_date 
    const daysRemaining = getRemainingDays(submissionDate);
    const submissionStatus = topicTag?.aana_evaluation_form_status

    return { submissionDate, daysRemaining, submissionStatus, topicTag, levelTag, lessonTag };
    // const userTagQuery = `
    //   SELECT * FROM crna_user_tag 
    //   WHERE user_id = $1 AND (tag_id = $2 AND tag_type = 'level' OR tag_id = $3 AND tag_type = 'feedback-lesson' 
    //   OR tag_id = $3 AND tag_type = 'topic');
    // `;
    // const tagRes = await client.query(userTagQuery, [user_id, level_id, lesson_id]);

    // const tags = tagRes.rows;
    // const levelTag = tags.find((tag) => tag.tag_type === 'level');
    // const lessonTag = tags.find((tag) => tag.tag_type === 'feedback-lesson');
    // const topicTag = tags.find((tag) => tag.tag_type === 'topic');

    // if (isCeSubmission && (!levelTag || !lessonTag)) {
    //   throw new Error(ERROR_CODES.INVALID_DATA.message);
    // }
    // const submissionDate = topicTag?.submissionDate 
    // //levelTag?.submission_date || lessonTag?.submission_date;
    // const isLessonCompleted = levelTag?.is_lesson_complete;
    // const daysRemaining = getRemainingDays(submissionDate);
    // const submissionStatus = levelTag?.aana_evaluation_form_status || lessonTag?.aana_evaluation_form_status;

    // return { submissionDate, daysRemaining, levelTag, lessonTag, isLessonCompleted, submissionStatus };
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

  static async updateTagsWithAanaResponseAndCompletion(client, topic_id, updatePayload, aanaStatus, isComplete, tags, userId) {
    await client.query('BEGIN');
    // console.log('*** tags ******')
    // console.log(tags)
    // console.log('****** topic id *******')
    // console.log(topic_id)
    try {
      await Promise.all(
        tags.map((id) =>
          client.query(
            `UPDATE crna_user_tag
            SET user_answer_count = COALESCE(user_answer_count, 0) + 1
            WHERE tag_id = $1 AND user_id = $2`,
            [id, userId],
          ),
        ),
      );

      await client.query(
        `UPDATE crna_user_tag
        SET aana_evaluation_form_response = $1,
            aana_evaluation_form_status = $2,
            evaluation_form_payload = $3,
            is_lesson_complete = $4,
            updated_at = $5
        WHERE tag_id = $6 AND user_id = $7`,
        [
          updatePayload.aana_evaluation_form_response,
          aanaStatus,
          updatePayload.evaluation_form_payload,
          isComplete,
          new Date(),
          topic_id,
          userId,
        ],
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }

    // await Promise.all(
    //   tags.map((id) =>
    //     client.query(
    //       `UPDATE crna_user_tag
    //        SET user_answer_count = COALESCE(user_answer_count, 0) + 1
    //        WHERE id = $1`,
    //       [
    //        id,
    //       ],
    //     ),
    //   ),
    // );
    // await client.query(
    //   `UPDATE crna_user_tag
    //    SET aana_evaluation_form_response = $1,
    //        aana_evaluation_form_status = $2,
    //        evaluation_form_payload = $3,
    //        is_lesson_complete = $4,
    //        updated_at = $5
    //    WHERE id = $6`,
    //   [
    //     updatePayload.aana_evaluation_form_response,
    //     aanaStatus,
    //     updatePayload.evaluation_form_payload,
    //     isComplete,
    //     new Date(),
    //     topic_id,
    //   ],
    // )
  }

  static async handleAanaOnlySubmission(client, user_id, topic_id, topicTag, userCreditsValue, topicCreditsValue, aanaId) {

    const { updatePayload, aanaMessage, aanaStatus } =
      await this.submitFormToAana(client, topicCreditsValue, topic_id, aanaId, topicTag);

    if (aanaStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
      await this.updateUserCredits(client, user_id, userCreditsValue, topicCreditsValue);
    }

    await this.updateTagsWithAanaResponse(
      client,
      [topicTag].filter(Boolean),
      updatePayload,
      aanaStatus
    );

    return { success: aanaStatus === CONSTANTS.AANA_STATUSES.SUCCESS, aanaMessage, aanaStatus };
  }

  static async getAanaDetails(client, topic_id) {
    const topicQuery = `
      SELECT * FROM aana_details WHERE topic_id = $1
    `;
    const aanaData = await client.query(topicQuery, [topic_id]);
    return aanaData.rows[0];
  }

  static findOldestDate = (evaluation_form_payload) => {
    let oldest = null;

    if (evaluation_form_payload && Object.keys(evaluation_form_payload).length > 0) {
      for (const dateStr of Object.keys(evaluation_form_payload)) {
        const date = new Date(dateStr);
        if (!isNaN(date)) {
          if (!oldest || date < oldest) {
            oldest = date;
          }
        }
      }
    }

    const resultDate = oldest || new Date();
    return resultDate.toISOString().split('T')[0];
  };
  static async validateQuestion(client, question_id) {
    const query = `
      SELECT 1
      FROM crna_tag_tag_rel ttr
      INNER JOIN crna_tag t ON t.id = ttr.tag_id
      WHERE ttr.type = 'question' AND ttr.parent_id IS NULL AND t.id = $1
      LIMIT 1;
    `;
    const { rowCount } = await client.query(query, [question_id]);
  
    if (rowCount === 0) {
      throw new Error(errorMessages.INVALID_DATA.message);
    }
  }
  

}

module.exports = { EvaulationFormDal };
