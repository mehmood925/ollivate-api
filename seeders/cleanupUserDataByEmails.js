require("dotenv").config();
const { logger } = require("../src/utils/logger");

const { PaymentDal } = require("../src/dal/userPaymentDal");
const { updateHearts } = require("../src/utils/heart");
const { UserSubscriptionDal } = require("../src/dal/userSubscription");

async function fetchUsersByEmails(client, emails) {
  const query = `SELECT * FROM "user" WHERE email = ANY($1)`;
  const response = await client.query(query, [emails]);
  return response.rows;
}

async function deleteRecordsByUserIds(client, tables, userIds) {
  for (const table of tables) {
    const query = `DELETE FROM ${table} WHERE user_id = ANY($1) RETURNING *;`;
    const response = await client.query(query, [userIds]);
    logger.info(`Deleted ${response.rowCount} records from ${table}`);
  }
}

async function getUserPremiumSubscription(userId) {
  const hasPaidSubscription = await UserSubscriptionDal.getUserPremiumSubscription(userId);
  logger.info(`User ID: ${userId} - Has Paid Subscription: ${hasPaidSubscription}`);
  return hasPaidSubscription;
}

async function postCleanupActions(user) {
  const isPremium = await getUserPremiumSubscription(user.id);
  const freeSubscription = await PaymentDal.getFreeSubscription();

  await updateHearts({ userId: user.id, isPremium });

  await PaymentDal.updateUserSubscription(
    user.id,
    freeSubscription.id,
    isPremium
  );

  logger.info(`Updated subscription and hearts for user ID: ${user.id}`);
}

async function cleanupUserDataByEmails({client}) {
  try {
    //We will replace this with emails provided by client we will use a file for this
    const emails = [
      "ehsanumar1345@gmail.com",
      "ehsanumar12345@gmail.com",
      "ehsanumar12345@outlook.com",
    ];

    const tables = ["user_subscription", "user_subscription_history", "user_payment"]; // Default tables

    logger.info("Fetching users for given emails...");

    const users = await fetchUsersByEmails(client, emails);

    if (users.length === 0) {
      logger.info("No users found for the provided emails.");
      return;
    }

    logger.info(`Found ${users.length} users`);
    const userIds = users.map(user => user.id);

    await deleteRecordsByUserIds(client, tables, userIds);

    logger.info("Performing post-cleanup operations...");
    for (const user of users) {
      await postCleanupActions(user);
    }

    logger.info(`Successfully cleaned up and updated data for users: ${userIds.join(", ")}`);

  } catch (error) {
    logger.error("Error during user data cleanup:", error.message);
  }
}

module.exports = { cleanupUserDataByEmails };
