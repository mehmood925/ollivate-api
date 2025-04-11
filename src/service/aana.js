require('dotenv').config();
const SoapClient = require('../utils/soapClient');
const logger = require('../utils/logger');
const ERROR_CODES = require('../constant/error-messages');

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
      // return result.IsValidAanaMemberResult;
      const methods = Object.keys(client).filter(key => 
        typeof this.client[key] === 'function' && 
        !key.startsWith('_') && 
        key !== 'describe' &&
        key !== 'setSecurity'
      );
      return {
        methods,
        result,
      };
    } catch (error) {
      logger.error(`AANA verification error: ${error.message}`, { params });
      throw new Error(ERROR_CODES.FAILED_TO_VERIFY_AANA_MEMBERSHIP);
    }
  }

  static async submitReport(params) {
    try {
      const client = await this.getClient();
      const result = await client.callMethod('SubmitCeCreditsAsync', params);
      return result.SubmitCeCreditsResult;
    } catch (error) {
      logger.error(`AANA report submission error: ${error.message}`, {
        params,
      });
      throw new Error(ERROR_CODES.FAILED_TO_SUBMIT_CE_CREDITS);
    }
  }
}

module.exports = AanaService;
