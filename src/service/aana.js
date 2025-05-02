require('dotenv').config();
const SoapClient = require('../utils/soapClient');
const { logger } = require('../utils/logger');
const ERROR_CODES = require('../constant/error-messages');
const { UserService } = require('./user');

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
      const result = await client.callMethod('IsValidAanaMemberAsync', params);
      await UserService.updateAanaDetails(
        params.user_id,
        result.IsValidAanaMemberResult ? 'verified' : 'unverified',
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
}

module.exports = AanaService;
