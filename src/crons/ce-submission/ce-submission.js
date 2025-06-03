const cron = require('node-cron');
const CustomError = require('../../utils/error');
const ERROR_CODES = require('../../constant/error-messages');
const { logger } = require('../../utils/logger');
const fetchPendingCeSubmissions = require('./tasks/fetchPendingCeSubmissions');
const processCeSubmissions = require('./tasks/processCeSubmissions');
const fetchUsersQuests = require('./tasks/fetchQuestsData');
const processCeSubmissionQuest = require('./tasks/processUserQuest');
const { CeSubmissionHistoryDal } = require('../../dal/ceSubmissionHistory');
class CeSubmissionCron {
  static async scheduleCeSubmissionProcessing() {
    cron.schedule('*/15 * * * *', async () => {
      try {
        logger.info('CE SUBMISSION CRON JOB EXECUTED');
        const pendingSubmissions = await fetchPendingCeSubmissions();
        const successfulCeSubmissionsUsers = []
        for (const [userId, submissions] of Object.entries(pendingSubmissions)) {
          const IsSubmissionSuccessful = await processCeSubmissions(parseInt(userId), submissions);
          // process ce quest if submission is successful
          if (IsSubmissionSuccessful) {
            successfulCeSubmissionsUsers.push(parseInt(userId))
          }
        }
        if (successfulCeSubmissionsUsers.length === 0) { return }
        const usersQuests = await fetchUsersQuests({ userIds: successfulCeSubmissionsUsers });
        const ceSubmissionHistroy = await CeSubmissionHistoryDal.getByIndexes({
          index: {
            user_id: successfulCeSubmissionsUsers
          }
        });
        logger.info('Successful Ce Submissions Users', JSON.stringify(successfulCeSubmissionsUsers));
        await Promise.all(
          usersQuests.map(userQuest => {
            return processCeSubmissionQuest({
              userId: userQuest.userId,
              ceCredits: userQuest.ceCredits,
              data: userQuest,
              ceSubmissionHistroy
            });
          })
        );

      } catch (error) {
        logger.error('Error in CE Submission Cron:', error.message);
        throw new CustomError(ERROR_CODES.CE_SUBMISSION.message);
      }
    });
  }
}

module.exports = { CeSubmissionCron };
