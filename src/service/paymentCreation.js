const { StripeService }  = require('./payment'); 
class PaymentCreationService {
    
    static async createPayment(data, user) {
        try {
        const retrieveClientSecretAndData = await StripeService.handleSubscription(data, user)
          return retrieveClientSecretAndData;
        } catch (error) {
          console.error("Error:", error);
          throw new Error(error.message);
        }
      }

    static async confirmPayment(data, user){
      try {
        const confirmPayment = await StripeService.handleConfirmPayment(data, user)
        return confirmPayment;
        } catch (error) {
          console.error("Error:", error);
          throw new Error(error.message);
        }
    }
      
}
module.exports = { PaymentCreationService };