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

    let isPremium = true;
    // if(userRole === CONSTANTS.ROLE_SRNA){
    //   isPremium = await SubmitQuestionUtilClass.validateHearts({
    //     userId: user.id,
    //   });
    // }else if(userRole === CONSTANTS.ROLE_CRNA){
    //   isPremium = true

    // }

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
    // const _cacheRecord = {
    //   timestamp: new Date(Date.now()).getTime(),
    //   phone: user.phone,
    //   email: user.email,
    // };
    // await RedisCache.set(CONSTANTS.USER_RESPONSE_TIMESTAMPS, user.id, _cacheRecord);

    /* Daily quests module function call */
    if(userRole === CONSTANTS.ROLE_SRNA){
      processDailyQuests({
        userId,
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


}

module.exports = { SubmitSpaceRepetitionService };
