const path = require('path');
const { CONSTANTS } = require('../../../constant/constant');
const { CrnaUserTagDal, UserDal } = require('../../../dal');
const { AAnaDetailDal } = require('../../../dal/aanaDetail');
const {  CeSubmissionHistoryDal } = require('../../../dal/ceSubmissionHistory');
const AanaService = require('../../../service/aana');
const { AanaCertificateService } = require('../../../service/aanaCertificate');
const { UserService } = require('../../../service/user');

const { getLatestTimestamp, getCreditsFromOldestPayload } = require('../../../utils/evaluationForm');
const { uploadFileToS3Folder } = require('../../../utils/s3BucketConfig');
const { replaceDocPlaceholders, dateFormat, jsDateToMillis, generateDocBufferToPdfBuffer } = require('../../../utils/common');

async function saveAanaCertificate(params){
    try{
        const { userId, topicId } = params;
        const user = await UserDal.getByIndex('id', userId);
        const userTag = await CrnaUserTagDal.getTagUserTagColsSpecific({ tagId: topicId, userId, cols: ['ut.aana_evaluation_form_status, ut.submission_date, t.ce_credits', 'ut.evaluation_form_payload'] })
        const aanaDetails = await AAnaDetailDal.getByFilter({ filter: { topic_id: topicId }, cols: ['course_end_date', 'course_id', 'class_id'] })
        const aanaDetail = aanaDetails.length ? aanaDetails.pop() : {};

        const aanaEvaluationResponseDynamicDateKey = (Object.keys(userTag.evaluation_form_payload) || {}) [0]
        const result = {
            hospital_name: '',
            user_name: user.aana_name ?? user.display_name,
            aana_member_id: userTag.evaluation_form_payload[aanaEvaluationResponseDynamicDateKey]?.aanaMemberID,
            date_of_participation: dateFormat(jsDateToMillis(userTag.submission_date)),
            ce_credits_awarded: userTag.ce_credits,
            class_id: aanaDetail?.class_id,
            code_number: aanaDetail?.course_id,
            expiration_date: dateFormat(jsDateToMillis(aanaDetail?.course_end_date))
        };
      
        //Replacing doc file placeholders 
        const filePath = path.resolve(__dirname, '../../../data/documents/aana_certificate.docx');
        const doc = replaceDocPlaceholders(result, filePath)
        
        // Generate docx buffer (in-memory)
        const docxBuf = doc.getZip().generate({ type: 'nodebuffer' });
    
        // Convert docx buffer to pdf (also in-memory)
        const buffer = await generateDocBufferToPdfBuffer(docxBuf);
        const file = { buffer, mimetype: 'application/pdf' }
        const fileName = `${userId}_${topicId}_aana_certificate.pdf`;
        const certificate = await uploadFileToS3Folder(file, fileName, CONSTANTS.AANA_CERTIFICATES_S3_FOLDER_PATH)
        AanaCertificateService.saveCertificate({ topic_id: topicId, user_id: userId, certificate })
    }catch(err){
        console.log('Error while generating aana certificate', err)
    }
}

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
            Promise.all(userSubmissions.map(submission => saveAanaCertificate({ userId, topicId: submission?.tag_id })))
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
