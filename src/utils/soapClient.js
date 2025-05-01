const soap = require('soap');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('./error');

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
      const methods = []
      for (const serviceName in this.client.wsdl.definitions.services) {
        const service = this.client.wsdl.definitions.services[serviceName];
        for (const portName in service.ports) {
          const port = service.ports[portName];
          const binding = port.binding;
          for (const methodName in binding.methods) {
            methods.push(methodName)
          }
        }
      }

      // const result = await this.client[methodName](args);
      // return result[0];
      return methods
    } catch (error) {
      console.log(error);
    }
  }
}

module.exports = SoapClient;
