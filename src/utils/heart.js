require('dotenv').config();
const { ExamDal } = require('../dal/exam');
const { UserDal } = require('../dal/user');
const { logger } = require('./logger');

const updateHearts = async ({ userId, isPremium }) => {
  try {
    let heart = 5;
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
    return user.is_premium;
  } catch (error) {
    logger.info(`Error getting membership ${userId}:`);
    logger.info(error.message);
    throw error;
  }
};

const checkLatestCreatedExam = async ({ userId }) => {
  try {
    const exam = await ExamDal.getLatestExam({ userId });
    if (!exam) return true;
    const currentDate = new Date().toISOString().split('T')[0];
    const createdDate = new Date(exam.created_at).toISOString().split('T')[0];
    let flag = true;
    if (currentDate === createdDate) {
      flag = false;
    }
    return flag;
  } catch (error) {
    logger.info(`Error getting membership ${userId}:`);
    logger.info(error.message);
    throw error;
  }
};

module.exports = { updateHearts, checkMembership, checkLatestCreatedExam };
