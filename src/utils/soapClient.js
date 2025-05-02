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

  // async callMethod(methodName, args) {
  //   if (!this.client) {
  //     await this.initialize();
  //   }
  //   try {
  //     const methods = Object.keys(this.client).filter(
  //       (key) => typeof this.client[key] === 'function'
  //     );
  //     logger.log('methods available', methods);

  //      const result = await this.client[methodName](args);
  //      return result;
  //   } catch (error) {
  //     console.log(error);
  //   }
  // }

  async callMethod(methodName, args) {
    if (!this.client) {
      await this.initialize();
    }
    try {
      const methods = Object.keys(this.client).filter(
        (key) => typeof this.client[key] === 'function'
      );
      logger.log('methods available', methods);
  
      // Check if the method exists
      if (!this.client[methodName] || typeof this.client[methodName] !== 'function') {
        throw new CustomError(
           `Method '${methodName}' not found in SOAP client`
          
        );
      }
  
      const result = await this.client[methodName](args);
      return result[0];
    } catch (error) {
      console.log(error);
      throw new CustomError(
         `SOAP method execution error: ${error.message}`
      );
    }
  }
  
}

module.exports = SoapClient;
