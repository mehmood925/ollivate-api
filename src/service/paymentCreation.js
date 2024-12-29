const { StripeService }  = require('./createPayment'); 
class PaymentCreationService {
    
    static async createPayment(data, user) {
        try {
        const retrieveClientSecretAndData = await StripeService.createPayment(data, user)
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

    static async updatePayment(data, user){
      try {
        const upgradePayment = await StripeService.handleUpdateSubscription(data, user)
        return upgradePayment;
        } catch (error) {
          console.error("Error:", error);
          throw new Error(error.message);
        }
    }

    
      
}
module.exports = { PaymentCreationService };