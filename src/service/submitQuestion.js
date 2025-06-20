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
const { processDailyQuests } = require('../utils/questAlgorithm');
const RedisCache = require('../utils/cache');
const { UserDal, CrnaTagDal, CrnaUserTagDal } = require('../dal');
const { getUserRole } = require('../utils/authorization');
const { TagService } = require('./tag');
const { processCRNADailyQuests } = require('../utils/crnaQuestAlgorithm');

class SubmitQuestionService {
  static submitQuestionResponse = async (params) => {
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
    // await SubmitQuestionUtilClass.bruteForceCheck(user.id);
    const { title: userRole } = await getUserRole(user?.role_id);
   
    /* Hierarchy validation */
    const lessonId = question.lessonId;
    const levelId = question.levelId;

    const lesson = await SubmitQuestionUtilClass.validateInput(
      lessonId,
      levelId,
      userRole
    );

    if (
      lesson.version === CONSTANTS.REVISED ||
      lesson.title === 'Revised Lesson'
    ) {
      logger.info(
        `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing revised lesson`,
      );
      return await RevisedLessonQuestionSubmissionClass.processRevisedLesson({
        lessonId,
        user,
        question,
      });
    }
    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing normal lesson`,
    );
    return await this.processNormalLesson({
      lessonId,
      user,
      question,
      userRole,
      levelId
    });
  };

  static submitRedoQuestionResponse = async (params) => {
    const { user, question } = params;
    console.log("PARAMS:::", params);
    const pong = await RedisCache.ping();

    logger.info(
      `API >> Save User Redo Response >> userId: ${user.id}, questionId: ${question.questionId}, ================================================`,
    );
    logger.info(
      `API >> Save User Redo Response >> userId: ${user.id}, questionId: ${question.questionId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    logger.info(
      `API >> Save User Redo Response >> userId: ${user.id}, questionId: ${question.questionId}`,
    );
    const { title: userRole } = await getUserRole(user?.role_id);

    /* Hierarchy validation */
    const lessonId = question.lessonId;
    const levelId = question.levelId;

    logger.info(
      `API >> Save User Redo Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing normal lesson`,
    );
    return await this.processNormalRedo({
      lessonId,
      user,
      question,
      userRole,
      levelId
    });
  };

  // static async getTopicCompletion(levelId, userId) {
  //   const parent = await CrnaTagDal.getParent(levelId);
  //   // const topicData = await CrnaUserTagDal.getTagUserTag(parent.parent_id, userId);
  //   // await TagService.crnaCalculateProgressRecursive(
  //   //   topicData,
  //   //   userId,
  //   // );
  //   // const completedLevels = topicData.levels?.filter(level => level.progress >= 100);
  //   // return completedLevels.length === topicData.levels.length - 1 // ignore the feedback level
  // }
  

  static processNormalLesson = async (params) => {

    const { lessonId, user, question, userRole = CONSTANTS.ROLE_SRNA, levelId } = params;

    let isPremium = false;
    if(userRole === CONSTANTS.ROLE_SRNA){
      isPremium = await SubmitQuestionUtilClass.validateHearts({
        userId: user.id,
      });
    }else if(userRole === CONSTANTS.ROLE_CRNA){
      isPremium = true

    }

    logger.info(
      `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, lessonId: ${lessonId}, processing normal lesson, isPremium: ${isPremium}`,
    );

    const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
      question.questionId,
      userRole
    );

    /* Fetch Revised Questions of this lesson */
    const { cacheObj, isRevised, isAttemptedBefore } =
      await this.checkNormalQuestionsForLessonInCache({
        userId: user.id,
        lessonId,
        questionId: question.questionId,
      });

    /** Process Question based on question format */
    switch (format) {
      case CONSTANTS.MCQ:
        return await this.processNormalMCQ({
          user,
          question,
          format,
          lessonId,
          cacheObj,
          isRevised,
          isPremium,
          isAttemptedBefore,
          userRole,levelId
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
      lessonId,
      cacheObj,
      isRevised,
      isPremium,
      isAttemptedBefore,
      userRole,
      levelId
    } = params;
    const userId = user.id;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: ProcessNormalMCQ`,
    );
    /* Answer validation */
    const { isCorrect, hintChecked, correctAnswers } =
      await SubmitQuestionUtilClass.validateResponse(question, user, userRole);

    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
    );

    let xp = await SubmitQuestionUtilClass.calculateXp(
      question,
      isCorrect,
      isAttemptedBefore,
      hintChecked,
      userRole
    );
    
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, lessonId: ${lessonId}, normal lesson: xpAchieved: ${xp}`,
    );

    const cacheObjResponse = await this.updateNormalQuestionsInCache({
      questionId: question.questionId,
      userId,
      lessonId,
      cacheObj,
      isCorrect,
      isRevised,
      xp,
    });

    /* User Tags records processing */
    const isLessonCompleted = await this.processNormalLessonUserTags({
      questionId: question.questionId,
      userId,
      lessonId,
      isCorrect,
      cacheObjResponse,
      isRevised,
      userRole,
      levelId
    });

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

    const lessonXp = cacheObj.questions
      .filter((obj) => obj.isAttemptedCorrect)
      .reduce((sum, obj) => sum + obj.xp_achieved, 0);

    if (isLessonCompleted && streakPopup) {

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
      isLessonCompleted,
      lessonXp,
      isFirstLesson: isLessonCompleted ? streakPopup : false,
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
      } else if (userRole === CONSTANTS.ROLE_CRNA) {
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

  static checkNormalQuestionsForLessonInCache = async (params) => {
    let { userId, lessonId, questionId } = params;
    let revisedQuestions = await RedisCache.get(
      CONSTANTS.CACHE_LESSON,
      `${userId}:${lessonId}`,
    );

    if (!revisedQuestions) {

      throw new CustomError(ERROR_CODES.REVIESED_LESSON_NOT_FOUND);
    }
    let isRevised = false;
    let isAttemptedBefore = false;
    const cacheObj = JSON.parse(revisedQuestions);

    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing normal lesson, cache questions length: ${cacheObj.questions.length}`,
    );
    const [cacheQuestion] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );

    if (!cacheQuestion) {

      throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
    }
    if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {

      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
    }
    if (cacheQuestion?.isAttempted && !cacheQuestion?.isAttemptedCorrect) {

      isAttemptedBefore = true;
    }
    if (cacheQuestion.questionVersion === 'new') isRevised = false;
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, processing normal lesson, isRevised: ${isRevised}, isAttemptedBefore: ${isAttemptedBefore}`,
    );
    
    return { cacheObj, isRevised, isAttemptedBefore };
  };

  static updateNormalQuestionsInCache = async (params) => {
    let { questionId, userId, lessonId, cacheObj, isCorrect, isRevised, xp } =
      params;

    const [question] = cacheObj.questions.filter(
      (obj) => obj.questionId === questionId,
    );
    question.isAttempted = true;
    question.xp_achieved = question.xp_achieved > 0 ? question.xp_achieved : xp;

    if (isCorrect) question.isAttemptedCorrect = true;

    const index = cacheObj.questions.findIndex(
      (obj) => obj.questionId === questionId,
    );

    if (index !== -1) {
      cacheObj.questions.splice(index, 1);
      cacheObj.questions.push(question);
    }

    cacheObj.answeredQuestions = cacheObj.questions.filter(
      (obj) => obj.isAttemptedCorrect,
    ).length;

    cacheObj.progress =
      (cacheObj.answeredQuestions / cacheObj.totalQuestions) * 100;

    await RedisCache.set(CONSTANTS.CACHE_LESSON, `${userId}:${lessonId}`, cacheObj);

    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: progress: ${cacheObj.progress}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: totalQuestions: ${cacheObj.totalQuestions}`,
    );
    logger.info(
      `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: answeredQuestions: ${cacheObj.answeredQuestions}`,
    );
    // logger.info(
    //   `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, lessonId: ${lessonId}, normal lesson : updated the data in cache: lessonXp: ${responseObject.lessonXp}`,
    // );
    return cacheObj;
  };

  static processNormalRedo = async (params) => {
  const { levelId, user, question } = params;

  logger.info(
    `API >> Save User Response >> userId: ${user.id}, questionId: ${question.questionId}, levelId: ${levelId}, processing normal redo`,
  );

  const format = await SubmitQuestionUtilClass.validateQuestionFromTags(
    question.questionId
  );

  // Fetch cache for this redo level
  const { cacheObj, isRevised, isAttemptedBefore } =
    await this.checkNormalQuestionsForRedoLevelInCache({
      userId: user.id,
      levelId,
      questionId: question.questionId,
    });

  /** Process Question based on question format */
  switch (format) {
    case CONSTANTS.MCQ:
      return await this.processNormalMCQRedo({
        user,
        question,
        format,
        levelId,
        cacheObj,
        isRevised,
        isAttemptedBefore,
      });
    case 'FITB':
    case 'BOOLEAN':
    case 'MATCH':
      return null;
    default:
      return null;
  }
};

  static checkNormalQuestionsForRedoLevelInCache = async (params) => {
  const { userId, levelId, questionId } = params;
  let redoQuestions = await RedisCache.get(
    CONSTANTS.CACHE_REDO_LEVEL,
    `${userId}:${levelId}`,
  );

  if (!redoQuestions) {
    throw new CustomError(ERROR_CODES.REDO_LEVEL_NOT_FOUND);
  }
  let isRevised = false;
  let isAttemptedBefore = false;
  const cacheObj = JSON.parse(redoQuestions);

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, processing redo level, cache questions length: ${cacheObj.questions.length}`,
  );
  console.log("CACHE OBJECT:::", cacheObj);
  const [cacheQuestion] = cacheObj.questions.filter(
    (obj) => obj.questionId === questionId,
  );

  if (!cacheQuestion) {
    throw new CustomError(ERROR_CODES.REVIESED_QUESTION_NOT_FOUND);
  }
  if (cacheQuestion?.isAttempted && cacheQuestion?.isAttemptedCorrect) {
    throw new CustomError(ERROR_CODES.QUESTION_ALREADY_SUBMITTED);
  }
  if (cacheQuestion?.isAttempted && !cacheQuestion?.isAttemptedCorrect) {
    isAttemptedBefore = true;
  }
  if (cacheQuestion.questionVersion === 'new') isRevised = false;
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, processing redo level, isRevised: ${isRevised}, isAttemptedBefore: ${isAttemptedBefore}`,
  );

  return { cacheObj, isRevised, isAttemptedBefore };
};

static processNormalMCQRedo = async (params) => {
  const {
    user,
    question,
    format,
    levelId,
    cacheObj,
    isRevised,
    isAttemptedBefore
  } = params;
  const userId = user.id;
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, redo: processNormalMCQRedo`,
  );
  // Answer validation
  const { isCorrect, hintChecked, correctAnswers } =
    await SubmitQuestionUtilClass.validateResponse(question, user);

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, redo: isCorrect: ${isCorrect}, hintChecked: ${hintChecked}`,
  );

  let xp = await SubmitQuestionUtilClass.calculateXp(
    question,
    isCorrect,
    isAttemptedBefore,
    hintChecked
  );

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${question.questionId}, levelId: ${levelId}, redo: xpAchieved: ${xp}`,
  );

  const cacheObjResponse = await this.updateNormalQuestionsInCacheRedo({
    questionId: question.questionId,
    userId,
    levelId,
    cacheObj,
    isCorrect,
    isRevised,
    xp,
  });

  // User Tags records processing (minimal)
  console.log("question.questionId,", question.questionId)
  console.log("userId,", userId)
  console.log("levelId", levelId)
  console.log("cacheObjResponse", cacheObjResponse)
  console.log("isRevised", isRevised)
  const isLessonCompleted = await this.processNormalLessonUserTagsRedo({
    questionId: question.questionId,
    userId,
    levelId,
    isCorrect,
    cacheObjResponse,
    isRevised,
  });

  // Streak Calculation placeholder
  let streakObj = { streak: 0, isUpdated: false, streakPopup: false };

  const { streak, isUpdated, streakPopup } = streakObj;
  logger.info(
    `API >> Save User Response >> userId: ${userId}, currentStreak: ${streak}`,
  );

  // Record Insertion in Cache required for Quest internal working and inactivity notifications
  const _cacheRecord = {
    timestamp: new Date(Date.now()).getTime(),
    phone: user.phone,
    email: user.email,
  };
  await RedisCache.set(CONSTANTS.USER_RESPONSE_TIMESTAMPS, user.id, _cacheRecord);

  const lessonXp = cacheObj.questions
    .filter((obj) => obj.isAttemptedCorrect)
    .reduce((sum, obj) => sum + obj.xp_achieved, 0);

  if (isLessonCompleted && streakPopup) {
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
    isLessonCompleted,
    lessonXp,
    isFirstLesson: isLessonCompleted ? streakPopup : false,
  };
};

// ---- updateNormalQuestionsInCacheRedo ----
static updateNormalQuestionsInCacheRedo = async (params) => {
  const { questionId, userId, levelId, cacheObj, isCorrect, isRevised, xp } = params;

  const [question] = cacheObj.questions.filter(
    (obj) => obj.questionId === questionId,
  );
  question.isAttempted = true;
  question.xp_achieved = question.xp_achieved > 0 ? question.xp_achieved : xp;

  if (isCorrect) question.isAttemptedCorrect = true;

  const index = cacheObj.questions.findIndex(
    (obj) => obj.questionId === questionId,
  );

  if (index !== -1) {
    cacheObj.questions.splice(index, 1);
    cacheObj.questions.push(question);
  }

  cacheObj.answeredQuestions = cacheObj.questions.filter(
    (obj) => obj.isAttemptedCorrect,
  ).length;

  cacheObj.progress =
    (cacheObj.answeredQuestions / cacheObj.totalQuestions) * 100;

  await RedisCache.set(CONSTANTS.CACHE_REDO_LEVEL, `${userId}:${levelId}`, cacheObj);

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: updated the data in cache`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: progress: ${cacheObj.progress}`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: totalQuestions: ${cacheObj.totalQuestions}`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: answeredQuestions: ${cacheObj.answeredQuestions}`,
  );
  return cacheObj;
};

// ---- processNormalLessonUserTagsRedo ----
static processNormalLessonUserTagsRedo = async (params) => {
  const {
    questionId,
    userId,
    levelId,
    isCorrect,
    cacheObjResponse,
    isRevised,
  } = params;

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: processNormalLessonUserTagsRedo`,
  );

  if (isRevised) {
    return cacheObjResponse.progress === 100;
  }

  return cacheObjResponse.progress === 100;
};

// ---- updateRevisedLessonInCacheRedo ----
static updateRevisedLessonInCacheRedo = async (params) => {
  const { questionId, userId, levelId, cacheObj, isCorrect, xp } = params;

  const [question] = cacheObj.questions.filter(
    (obj) => obj.questionId === questionId,
  );
  question.isAttempted = true;
  question.xp_achieved = question.xp_achieved > 0 ? question.xp_achieved : xp;

  if (isCorrect) question.isAttemptedCorrect = true;

  const index = cacheObj.questions.findIndex(
    (obj) => obj.questionId === questionId,
  );

  if (index !== -1) {
    cacheObj.questions.splice(index, 1);
    cacheObj.questions.push(question);
  }

  cacheObj.answeredQuestions = cacheObj.questions.filter(
    (obj) => obj.isAttemptedCorrect,
  ).length;

  cacheObj.progress =
    (cacheObj.answeredQuestions / cacheObj.totalQuestions) * 100;

  await RedisCache.set(
    CONSTANTS.CACHE_REDO_LEVEL,
    `${userId}:${levelId}`,
    cacheObj,
  );

  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: updated the data in cache`,
  );
  const responseObject = {
    progress: cacheObj.progress,
    totalQuestions: cacheObj.totalQuestions,
    answeredQuestions: cacheObj.answeredQuestions,
    lessonXp: cacheObj.questions
      .filter((obj) => obj.isAttemptedCorrect)
      .reduce((sum, obj) => sum + obj.xp_achieved, 0),
  };
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: progress: ${responseObject.progress}`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: totalQuestions: ${responseObject.totalQuestions}`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: answeredQuestions: ${responseObject.answeredQuestions}`,
  );
  logger.info(
    `API >> Save User Response >> userId: ${userId}, questionId: ${questionId}, levelId: ${levelId}, redo: lessonXp: ${responseObject.lessonXp}`,
  );
  return responseObject;
};
}

module.exports = { SubmitQuestionService };
