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
    logger.info(`[SOAP INIT] Creating SOAP client for WSDL: ${this.wsdlUrl}`);
    try {
      this.client = await soap.createClientAsync(this.wsdlUrl, this.options);
      logger.info('[SOAP INIT] SOAP client initialized successfully.');
      return this.client;
    } catch (error) {
      logger.error(`[SOAP INIT ERROR] Failed to initialize SOAP client: ${error.message}`, {
        stack: error.stack,
        wsdlUrl: this.wsdlUrl,
        options: this.options,
      });
      throw new CustomError(ERROR_CODES.SOAP_CLIENT_INITIALIZATION_ERROR.message);
    }
  }

  async callMethod(methodName, args) {
    if (!this.client) {
      logger.warn(`[SOAP CALL] Client not initialized. Initializing now...`);
      await this.initialize();
    }
 
    logger.info(`[SOAP CALL] Invoking method: ${methodName}`);
    logger.debug(`[SOAP CALL] With args: ${JSON.stringify(args)}`);
 
    try {
      const availableMethods = Object.keys(this.client).filter(
        (key) => typeof this.client[key] === 'function'
      );
      logger.debug(`[SOAP CALL] Available methods: ${availableMethods}`);
 
      const [result] = await this.client[methodName](args);
 
      logger.info(`[SOAP CALL SUCCESS] Method '${methodName}' executed successfully.`);
      logger.debug(`[SOAP CALL RESPONSE] ${JSON.stringify(result)}`);
 
      return result;
    } catch (error) {
      logger.error(`[SOAP CALL ERROR] Failed to call method '${methodName}': ${error.message}`, {
        stack: error.stack,
        args,
        methodName,
      });
      throw error;
    }
  }
  
}

module.exports = SoapClient;
