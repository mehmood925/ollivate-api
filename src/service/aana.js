require('dotenv').config();
const SoapClient = require('../utils/soapClient');
const { logger } = require('../utils/logger');
const ERROR_CODES = require('../constant/error-messages');
const { UserService } = require('./user');
const { CrnaTagDal, CrnaUserTagDal } = require('../dal');
const { CONSTANTS } = require('../constant/constant');
const CustomError = require('../utils/error');
const errorMessages = require('../constant/error-messages');
const { AAnaDetailDal } = require('../dal/aanaDetail');
const { dateFormat, jsDateToMillis, replaceDocPlaceholders, generateDocBufferToPdfBuffer } = require('../utils/common');
const path = require('path');

class AanaService {
  static async getClient() {
    const client = new SoapClient(process.env.ANA_WSDL_URL, {
      disableCache: true,
      forceSoap12Headers: false,
    });

    await client.initialize();
    return client;
  }

  static async verfiyAanaMember(params) {
    try {
      if (params.aana_status === CONSTANTS.AANA_USER_STATUSES.VERIFIED) {
        return true
      }
      const client = await this.getClient();
      const result = await client.callMethod('IsValidAanaMemberAsync', {
        aanaMemberID: params.aanaMemberID,
        lastName: params.lastName,
      });
      await UserService.updateAanaDetails(
        params.user_id,
        result.IsValidAanaMemberResult ? CONSTANTS.AANA_USER_STATUSES.VERIFIED : CONSTANTS.AANA_USER_STATUSES.UNVERIFIED,
        params.aanaMemberID,
        params.lastName,
      );
      return result.IsValidAanaMemberResult;
    } catch (error) {
      logger.error(`AANA verification error: ${error.message}`, { params });
      throw new Error(ERROR_CODES.FAILED_TO_VERIFY_AANA_MEMBERSHIP.message);
    }
  }

  static async submitReport(params) {
    try {
      const client = await this.getClient();
      const result = await client.callMethod('SubmitCeCreditsAsync', params);
      if (!result?.SubmitCeCreditsResult) {
        throw new Error(ERROR_CODES.INVALID_CREDIT_SUBMISSION_DATA.message);
      }
      return result.SubmitCeCreditsResult;
    } catch (error) {
      logger.error(`AANA report submission error: ${error.message}`, {
        params,
      });
      throw new Error(`${error}:${ERROR_CODES.FAILED_TO_SUBMIT_CE_CREDITS.message}`);
    }
  }

  static async #generatePDFBASE64Str(data) {
    //Replacing doc file placeholders 
    const filePath = path.resolve(__dirname, '../data/documents/aana_certificate.docx');
    const doc = replaceDocPlaceholders(data, filePath)
    
    // Generate docx buffer (in-memory)
    const docxBuf = doc.getZip().generate({ type: 'nodebuffer' });
  
    // Convert docx buffer to pdf (also in-memory)
    const pdfBuf = await generateDocBufferToPdfBuffer(docxBuf);

    // Return base64 string
    return pdfBuf.toString('base64');
  }
  
  
  static async aanaCertificate(params){
    const { topic_id, user } = params;
    const isTagTopic = await CrnaTagDal.isTagOfType(topic_id, CONSTANTS.TOPIC);
    if(!isTagTopic) throw new CustomError(errorMessages.INVALID_TOPIC_ID);
    
    const userTag = await CrnaUserTagDal.getTagUserTagColsSpecific({ tagId: topic_id, userId: user.id, cols: ['ut.aana_evaluation_form_status, ut.submission_date, t.ce_credits', 'ut.evaluation_form_payload'] })
    if(userTag.aana_evaluation_form_status !== CONSTANTS.AANA_STATUSES.SUCCESS) throw new CustomError(errorMessages.CERTIFICATE_NOT_AVAILABLE)
    const aanaDetails = await AAnaDetailDal.getByFilter({ filter: { topic_id }, cols: ['course_end_date', 'course_id', 'class_id'] })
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

    const file = await this.#generatePDFBASE64Str(result)
    return file;
  }
}

module.exports = AanaService;
