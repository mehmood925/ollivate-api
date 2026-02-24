require("dotenv").config();
const { defaultSubscripionEmails } = require("../src/data/text/userDefaultSubscriptionEmails");
const { logger } = require("../src/utils/logger");
const { resetUserSubscriptionsByEmails } = require("../src/utils/resetDefaultUserSubscription");

async function resetDefaultUserSubscriptions({ client }) {
  try {
    await resetUserSubscriptionsByEmails(client, defaultSubscripionEmails);
    logger.info(`Successfully reset subscriptions for users.`);
  } catch (error) {
    logger.error("Error during user data cleanup:", error.message);
  }
}

module.exports = { resetDefaultUserSubscriptions };
