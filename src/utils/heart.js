require('dotenv').config();
const { CONSTANTS } = require('../constant/constant');
const { ExamDal } = require('../dal/exam');
const { UserDal } = require('../dal/user');
const { logger } = require('./logger');

const updateHearts = async ({ userId, isPremium }) => {
  try {
    let heart = 10;
    let is_premium = false;
    if (isPremium) {
      heart = -1;
      is_premium = true;
    }
    await UserDal.updateById(userId, [
      {
        column: 'heart',
        value: heart,
      },
      {
        column: 'is_premium',
        value: is_premium,
      },
    ]);
  } catch (error) {
    logger.info(`Error Updating Hearts ${userId}:`);
    logger.info(error.message);
    throw error;
  }
};

const checkMembership = async ({ userId }) => {
  try {
    const user = await UserDal.getByIndex('id', userId);
    return user.is_premium || user.free_trial_status === CONSTANTS.ACTIVE;
  } catch (error) {
    logger.info(`Error getting membership ${userId}:`);
    logger.info(error.message);
    throw error;
  }
};

const currentDateCreatedExamCount = async ({ userId }) => {
  try {
    const isPremium = await checkMembership({ userId });
    if (isPremium) return -1;
    const exams = await ExamDal.getCurrentDateExams({ userId });
    if (!exams) return 0;
    return exams.length;
  } catch (error) {
    logger.info(`Error getting current date exams ${userId}:`);
    logger.info(error.message);
    throw error;
  }
};

module.exports = { updateHearts, checkMembership, currentDateCreatedExamCount };
