require("dotenv").config();
const pool = require('../utils/database');
const { logger } = require("../../src/utils/logger");
const { PaymentDal } = require("../../src/dal/userPaymentDal");
const { updateHearts } = require("../../src/utils/heart");
const { UserSubscriptionDal } = require("../../src/dal/userSubscription");

// Fetch users by email
async function fetchUsersByEmails(client, emails) {
  const query = `SELECT * FROM "user" WHERE email = ANY($1)`;
  const response = await client.query(query, [emails]);
  return response.rows;
}

// Delete subscription-related records for users
async function deleteRecordsByUserIds(client, tables, userIds) {
  for (const table of tables) {
    const query = `DELETE FROM ${table} WHERE user_id = ANY($1) RETURNING *;`;
    const response = await client.query(query, [userIds]);
    logger.info(`Deleted ${response.rowCount} records from ${table}`);
  }
}

// Insert new free user subscription
async function insertNewUserSubscription(client, userId) {
  const query = `
    INSERT INTO user_subscription (
      user_id,
      subscription_id,
      subscription_date,
      auto_renewal_date,
      days_to_expire,
      stripe_customer_id,
      stripe_subscription_id,
      stripe_subscription_status,
      stripe_payment_intent_id,
      status,
      stripe_payment_invoice,
      stripe_subscription_scheduled_id,
      stripe_scheduled_start_date,
      expired_date
    ) VALUES ($1, 2, NOW(), NULL, NULL, NULL, NULL, 'paid', NULL, 'active', NULL, NULL, NULL, NULL)
  `;
  await client.query(query, [userId]);
  logger.info(`Inserted new user subscription for user ID: ${userId}`);
}

// Get premium subscription status for a user
async function getUserPremiumSubscription(userId) {
  const hasPaidSubscription = await UserSubscriptionDal.getUserPremiumSubscription(userId);
  logger.info(`User ID: ${userId} - Has Paid Subscription: ${hasPaidSubscription}`);
  return hasPaidSubscription;
}

// Perform post-cleanup actions (update hearts, subscription, etc.)
async function postCleanupActions(user) {
  const isPremium = await getUserPremiumSubscription(user.id);
  const subscription = await UserSubscriptionDal.getUserSubscriptionByUserId(user.id);

  await updateHearts({ userId: user.id, isPremium });

  await PaymentDal.updateUserSubscription(
    user.id,
    subscription.subscription_id,
    isPremium
  );

  logger.info(`Updated subscription and hearts for user ID: ${user.id}`);
}

// Reset subscriptions for multiple users by email
async function resetUserSubscriptionsByEmails(client, emails) {
  const tables = ["user_subscription", "user_subscription_history", "user_payment", "user_payment_method"];

  logger.info("Fetching users for given emails...");
  const users = await fetchUsersByEmails(client, emails);

  if (users.length === 0) {
    logger.info("No users found for the provided emails.");
    return;
  }

  const userIds = users.map(user => user.id);
  logger.info(`Found ${users.length} users`);

  await deleteRecordsByUserIds(client, tables, userIds);

  for (const user of users) {
    await insertNewUserSubscription(client, user.id);
    await postCleanupActions(user);
  }

  logger.info(`Successfully reset subscriptions for users: ${userIds.join(", ")}`);
}

// Reset subscription for specific users (e.g., UD Mercy users)
async function resetUserSubscriptionForUDMercyUsers(userId) {
  const client = pool;
  const tables = ["user_subscription", "user_subscription_history", "user_payment", "user_payment_method"];

  await deleteRecordsByUserIds(client, tables, [userId]);
  await insertNewUserSubscription(client, userId);
  await postCleanupActions({ id: userId });

  logger.info(`Successfully reset subscription for UD Mercy user ID: ${userId}`);
  client.end();
}

module.exports = {
  fetchUsersByEmails,
  deleteRecordsByUserIds,
  insertNewUserSubscription,
  getUserPremiumSubscription,
  postCleanupActions,
  resetUserSubscriptionsByEmails,
  resetUserSubscriptionForUDMercyUsers,
};
