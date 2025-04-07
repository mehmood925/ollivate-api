require('dotenv').config();
const SoapClient = require('../utils/soapClient');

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
      return this.processResponse(result);
    } catch (error) {
      console.log(error);
    }
  }

  static async submitReport(params) {
    try {
      const client = await this.getClient();
      const result = await client.callMethod('SubmitCeCreditsAsync', params);
      return this.processResponse(result);
    } catch (error) {
      console.log(error);
    }
  }
  
  
  static processResponse(response) {
    // Process and transform the SOAP response as needed
    if (!response || response.error) {
      console.log('Error occurred:', response.error);
    }
    
    return {
      status: response.status,
      data: response.data,
      timestamp: new Date().toISOString(),
      response: response,
    };
  }
}

module.exports = AanaService;
