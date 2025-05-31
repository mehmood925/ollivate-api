const {CrnaUserTagDal } = require('../../../dal');
const AanaService = require('../../../service/aana');
const { UserService } = require('../../../service/user');

const {  getLatestTimestamp, getCreditsFromOldestPayload } = require('../../../utils/evaluationForm');


async function processUserSubmissions(userId, userSubmissions) {
    try {
        // console.log('Processing user submissions for user ID:', userId, userSubmissions);
        const { evaluation_form_payload } = userSubmissions[0];
        const totalCreditsEarned = userSubmissions.reduce((total, submission) => {
            return total + getCreditsFromOldestPayload(submission);
        }, 0);

        console.log('Credit Earned:', { userId, earnedDate: evaluation_form_payload.earnedDate, totalCreditsEarned });

        const ceCreditsEarned = userSubmissions.length;
        const latestDate = getLatestTimestamp(evaluation_form_payload);
        const payload = {
            ...(evaluation_form_payload[latestDate] || {}),
            ceCreditsEarned,
        };

        const resp = await AanaService.submitReport(payload);
        // const resp = {
        //     "IsSubmissionSuccessful": true,
        //     "Message": "Credit submitted successfully.",
        //     "IsSubmissionValid": true
        // }
        const { IsSubmissionSuccessful } = resp;
        const status = IsSubmissionSuccessful ? 'success' : 'failed';

        await CrnaUserTagDal.UpdateCrnaUserTags(userSubmissions, "pending", payload, resp);
        await UserService.updateUserCredits(userId, ceCreditsEarned, IsSubmissionSuccessful);

        console.log(`Processed submissions for user ${userId} successfully`);
    } catch (error) {
      
        console.error(`Error processing user ${userId}:`, error);
        throw error;
    } 
}





module.exports = processUserSubmissions;
