const soap = require('soap');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('./error');
const { logger } = require('../utils/logger');

class SoapClient {
  constructor(wsdlUrl, options = {}) {
    this.wsdlUrl = wsdlUrl;
    this.options = options;
    this.client = null;
  }

  async initialize() {
    try {
      this.client = await soap.createClientAsync(this.wsdlUrl, this.options);
      return this.client;
    } catch (error) {
      console.log(error);
      throw new CustomError(ERROR_CODES.SOAP_CLIENT_INITIALIZATION_ERROR.message);
    }
  }

  async callMethod(methodName, args) {
    if (!this.client) {
      await this.initialize();
    }
    
    try {
      const methods = Object.keys(this.client).filter(
        (key) => typeof this.client[key] === 'function'
      );
      logger.info('methods available', JSON.stringify(this.client)); 
      const [result] = await this.client[methodName](args);
      return result;
    } catch (error) {
      console.log(error);
      logger.error(`Error calling SOAP method ${methodName}: ${JSON.stringify(error)}`, { args });
    }
  }
  
}

module.exports = SoapClient;
