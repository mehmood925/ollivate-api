const { CONSTANTS } = require('../../../constant/constant');
const { CrnaUserTagDal } = require('../../../dal');
const {  CeSubmissionHistoryDal } = require('../../../dal/ceSubmissionHistory');
const AanaService = require('../../../service/aana');
const { UserService } = require('../../../service/user');

const { getLatestTimestamp, getCreditsFromOldestPayload } = require('../../../utils/evaluationForm');


async function processUserSubmissions(userId, userSubmissions) {
    if (!userSubmissions || !userSubmissions.length) return false
    try {
        const { evaluation_form_payload } = userSubmissions[0]; // As all submissions have the same payload for now
        const totalCreditsEarned = userSubmissions.reduce((total, submission) => {
            return total + getCreditsFromOldestPayload(submission);
        }, 0);

        const ceCreditsEarned = totalCreditsEarned;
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
        const status = IsSubmissionSuccessful ? CONSTANTS.AANA_STATUSES.SUCCESS : CONSTANTS.AANA_STATUSES.FAILED;

        await CrnaUserTagDal.UpdateCrnaUserTags(userSubmissions, status, payload, resp);
        await UserService.updateUserCredits(userId, ceCreditsEarned, IsSubmissionSuccessful);
        if (IsSubmissionSuccessful) {
            await CeSubmissionHistoryDal.create({
                user_id: userId,
                ce_credits: ceCreditsEarned,
                awarded_at: Date.now(),
            })
        }

        console.log(`Processed submissions for user ${userId} successfully`);

        return IsSubmissionSuccessful
    } catch (error) {

        console.error(`Error processing user ${userId}:`, error);
        throw error;
    }
}





module.exports = processUserSubmissions;
