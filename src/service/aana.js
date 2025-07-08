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
const { uploadFileToS3 } = require('../utils/s3BucketConfig');
const { AanaCertificateService } = require('./aanaCertificate');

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
      logger.info(`AANA report submission request: ${JSON.stringify(params)}`);
      const client = await this.getClient();
      const result = await client.callMethod('SubmitCeCreditsAsync', params);
      logger.info(`AANA report submission response: ${JSON.stringify(result)}`);
      if (!result?.SubmitCeCreditsResult) {
        throw new Error(ERROR_CODES.INVALID_CREDIT_SUBMISSION_DATA.message);
      }
      return result.SubmitCeCreditsResult;
    } catch (error) {
      console.log('Error while submitting aana report', error)
      logger.error(`AANA report submission error: ${JSON.stringify(error)}`, {
        params,
      });
      throw new Error(`${error}:${ERROR_CODES.FAILED_TO_SUBMIT_CE_CREDITS.message}`);
    }
  }

  
  static async aanaCertificate(params){
    const { topic_id, user } = params;
    const topic = await CrnaTagDal.getTopicByIndex('id', topic_id);
    if(!topic) throw new CustomError(errorMessages.INVALID_TOPIC_ID);
    const filter = { user_id: user.id, topic_id }
    const certificate = await AanaCertificateService.getCertificate({ filter, cols: 'certificate' })

    if(!certificate.length) throw new CustomError(errorMessages.CERTIFICATE_NOT_AVAILABLE)
    
    return {
      ...certificate.pop(),
      topic: topic.title
    };
  }
}

module.exports = AanaService;
