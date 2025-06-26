const { SubmitQuestionUtilClass } = require('./submitQuestionUtil');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const ERROR_CODES = require('../constant/error-messages');
const { UserTagDal } = require('../dal/userTag');
const { TagDal } = require('../dal/tag');
const {
  RevisedLessonQuestionSubmissionClass,
} = require('./submitRevisedLessonQuestion');
const { logger } = require('../utils/logger');
const { processDailyQuests, processDailyQuestsRedo } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
const { UserDal, CrnaTagDal, CrnaUserTagDal } = require('../dal');
const { getUserRole } = require('../utils/authorization');
const { TagService } = require('./tag');
const { processCRNADailyQuests } = require('../utils/crnaQuestAlgorithm');

class SubmitSpaceRepetitionService {
  static submitSpaceRepetitionQuestionResponse = async (params) => {
    const { user, question } = params;
    const pong = await RedisCache.ping();

    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, ================================================`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}`,
    );
    const { title: userRole } = await getUserRole(user?.role_id);
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, processing normal lesson`,
    );
    return await this.processNormalLesson({
      user,
      question,
      userRole
    });
  };

  static processNormalLesson = async (params) => {

    const { user, question, userRole = CONSTANTS.ROLE_SRNA } = params;

    let isPremium = false;
    if(userRole === CONSTANTS.ROLE_SRNA){
      isPremium = await SubmitQuestionUtilClass.validateHearts({
        userId: user.id,
      });
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      isPremium = true

    }

    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, processing normal lesson, isPremium: ${isPremium}`,
    );

    const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
      question.questionId,
      userRole
    );

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processNormalMCQ({
          user,
          question,
          format,
          isPremium,
          userRole,
        });
      case 'FITB':
      case 'BOOLEAN':
      case 'MATCH':
        return null;
      default:
        return null;
    }
  };

  static processNormalMCQ = async (params) => {
    let {
      user,
      question,
      format,
      isPremium,
      userRole,
    } = params;
    const userId = user.id;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, normal lesson: ProcessNormalMCQ`,
    );
    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await SubmitQuestionUtilClass.validateResponse(question, user, userRole);

    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, normal lesson: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    let xp = await SubmitQuestionUtilClass.calculateXpSpaceRepetition(
      question,
      isCorrect,
      hintChecked,
      userRole
    );
    
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, normal lesson: xpAchieved: ${xp}`,
    );

    /* Streak Calculation */
    let streakObj = { streak: 0, isUpdated: false, streakPopup: false };

    if(userRole === CONSTANTS.ROLE_SRNA){
      streakObj =
        await SubmitQuestionUtilClass.processStreak({
          userId,
        });
    }
    const { streak, isUpdated, streakPopup } = streakObj;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, currentStreak: ${streak}`,
    );

    /* Database records preparation */
    await SubmitQuestionUtilClass.inserRecords({
      question,
      isCorrect,
      hintChecked,
      xp,
      userId,
      format,
      user,
      isPremium,
      userRole
    });

    /* Record Insertion in Cache required for Quest internal working and inactivity notifications */
    const _cacheRecord = {
      timestamp: new Date(Date.now()).getTime(),
      phone: user.phone,
      email: user.email,
    };
    await RedisCache.set(CONSTANTS.USER_RESPONSE_TIMESTAMPS, user.id, _cacheRecord);

    /* Daily quests module function call */
    if(userRole === CONSTANTS.ROLE_SRNA){
      processDailyQuests({
        userId,
      });
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      processCRNADailyQuests({
        userId
      });
    }


    if (streakPopup) {

      // update the streak popup to false in database
      await UserDal.updateById(userId, [
        {
          column: 'streak_popup',
          value: false,
        },
      ]);
    }

    return {
      isCorrect,
      correctAnswers,
      streak,
      isStreakUpdated: isUpdated,
      xpAchieved: xp,
      isFirstLesson: !!streakPopup
    };
  };

  static processNormalLessonUserTags = async (params) => {
    const {
      questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
      isRevised,
      userRole = CONSTANTS.ROLE_SRNA,levelId
    } = params;
    logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : processNormalLessonUserTags`,
    );
    let isLessonCompleted = false;
    let isLessonFlawless = false;

    if (isRevised) { 
      // something fishy --- marium 
      if (cacheObjResponse.progress === 100) return true;
      return false;
    }
    let preparedUserTags = [];
    if (userRole === CONSTANTS.ROLE_SRNA) {
      preparedUserTags = await TagDal.getParentDataInHierarchy(questionId);
    } else if (userRole === CONSTANTS.ROLE_CRNA) {
      preparedUserTags = await CrnaTagDal.getParentDataInHierarchy(questionId);

    }

    for (let tag of preparedUserTags) {
      let existingUserTag = null;

      if (userRole === CONSTANTS.ROLE_SRNA) {
        existingUserTag = await UserTagDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: tag.id,
        });
      } else if (userRole === CONSTANTS.ROLE_CRNA) {
        existingUserTag = await CrnaUserTagDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: tag.id,
        });

      }

      logger.info(
        `API >> Save User Response >> userId: ${userId}, existingUserTagId: ${existingUserTag?.id}, existingUserTagType: ${existingUserTag?.tag_type}`,
      );
      if(userRole === CONSTANTS.ROLE_SRNA){
        if (!existingUserTag) {
          await UserTagDal.create({
            user_id: userId,
            tag_id: tag.id,
            tag_type: tag.type,
            user_answer_count: isCorrect ? 1 : 0,
            flawless: tag.type === CONSTANTS.QUESTION ? isCorrect : false,
          });
        } else {
          const answerCount = existingUserTag.user_answer_count + (isCorrect ? 1 : 0);
          if (tag.type === CONSTANTS.LESSON && isCorrect) {
            if (answerCount >= tag.total_no_of_questions) {
              isLessonCompleted = true;
              const wrongQuestionCount =
                await UserTagDal.getFlawlessQuestionsForLesson(tag.id, userId);
              if (wrongQuestionCount === 0) isLessonFlawless = true;
            }
  
          logger.info(
            `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},user_answer_count: ${answerCount}`,
          );
  
          if (isLessonFlawless) {
            await UserTagDal.updateById(existingUserTag.id, [
              { column: 'flawless', value: true },
            ]);
          }
  
          await UserTagDal.updateById(existingUserTag.id, [
            { column: 'user_answer_count', value: answerCount },
          ]);
        }
      }
    }
    else if (userRole === CONSTANTS.ROLE_CRNA) {
        if (!existingUserTag) {

          await CrnaUserTagDal.create({
            user_id: userId,
            tag_id: tag.id,
            tag_type: tag.type,
            user_answer_count: isCorrect ? 1 : 0,
            flawless: tag.type === CONSTANTS.QUESTION ? isCorrect : false,
          });

        } else {
          const answerCount = existingUserTag.user_answer_count + (isCorrect ? 1 : 0);
          const tagUpdates = [{ column: 'user_answer_count', value: answerCount }]
          await CrnaUserTagDal.updateById(existingUserTag.id, tagUpdates);
          logger.info(
            `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},user_answer_count: ${answerCount}`,
          );
          const isLessonCompleted = (tag.type === CONSTANTS.LESSON && isCorrect && answerCount >= tag.total_no_of_questions)

          if (isLessonCompleted) {
            const lessonUpdates = [{ column: 'is_lesson_complete', value: true }]
            logger.info(
              `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},is_lesson_complete `,
            );
            const wrongQuestionCount = await CrnaUserTagDal.getFlawlessQuestionsForLesson(tag.id, userId);
            if (wrongQuestionCount === 0) {
              lessonUpdates.push({ column: 'flawless', value: true })
              logger.info(
                `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},flawless `,
              );
            }
            /* update lesson complete and flawless */
            await CrnaUserTagDal.updateById(existingUserTag.id, lessonUpdates);
          }
          /** UPDATE submission_date for crna */
          if(tag.type === CONSTANTS.TOPIC && (answerCount >= tag.total_no_of_questions )) {
            const tagUpdates = [{ column: 'submission_date', value: new Date()}]
            await CrnaUserTagDal.updateById(existingUserTag.id, tagUpdates);
            logger.info(
              `API >> Save User Response >> userId: ${userId}, updating userTag record with tag_id: ${existingUserTag.id}, tag_type: ${existingUserTag.type},user_answer_count: ${answerCount}`,
            );
          }
        }
      }
    }
    if (cacheObjResponse.progress === 100) return true;
    return false;
  };

}

module.exports = { SubmitSpaceRepetitionService };
