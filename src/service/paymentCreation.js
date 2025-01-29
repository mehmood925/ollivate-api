const { StripeService } = require('./createPayment');
class PaymentCreationService {
  static async createUserPayment(data, user) {
    try {
      const retrieveClientSecretAndData = await StripeService.createUserPayment(
        data,
        user,
      );
      return retrieveClientSecretAndData;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async confirmUserPayment(data, user) {
    try {
      const confirmUserPayment = await StripeService.handleConfirmPayment(
        data,
        user,
      );
      return confirmUserPayment;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async updatePayment(data, user) {
    try {
      const upgradePayment = await StripeService.handleUpdateSubscription(
        data,
        user,
      );
      return upgradePayment;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async cancelSubscriptionSchedule(data, user) {
    try {
      const cancelSubscriptioSchedule =
        await StripeService.handleCancelSubscriptionSchedule(data, user);
      return cancelSubscriptioSchedule;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async cancelSubscription(data, user) {
    try {
      const cancelSubscription = await StripeService.handleCancelSubscription(
        data,
        user,
      );
      return cancelSubscription;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async handleStripeWebhook(req, res) {
    try {
      const webhookResponse = await StripeService.handleStripeWebhook(req, res);
      return webhookResponse;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async listUserPaymentHistory(user) {
    try {
      const listUserPaymentHistory =
        await StripeService.listUserPaymentHistory(user);
      return listUserPaymentHistory;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async listUserPaymentMethodHistory(user) {
    try {
      const listUserPaymentMethodHistory =
        await StripeService.listUserPaymentMethodHistory(user);
      return listUserPaymentMethodHistory;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async createUserPaymentMethod(data, user) {
    try {
      const userPaymentMethodData =
        await StripeService.createUserPaymentMethod(data, user);
      return userPaymentMethodData;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async updateUserPaymentMethod(data, user) {
    try {
      const updateUserPaymentMethodData =
        await StripeService.updateUserPaymentMethod(data, user);
      return updateUserPaymentMethodData;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async removeUserPaymentMethod(data, user) {
    try {
      const deletedUserPaymentMethodData =
        await StripeService.removeUserPaymentMethod(data, user);
      return deletedUserPaymentMethodData;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  
}
module.exports = { PaymentCreationService };
