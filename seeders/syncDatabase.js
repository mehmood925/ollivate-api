const { CONSTANTS } = require('../src/constant/constant');
const RedisCache = require('../src/utils/cache');
const { logger } = require('../src/utils/logger');

async function fetchSRNARoleId(client) {
  const query = `SELECT id FROM "role" WHERE title='${CONSTANTS.ROLE_SRNA}'`;
  const response = await client.query(query);
  return response.rows.pop();
}

async function fetchUsers(client, roleId) {
  const query = `SELECT * FROM "user" WHERE "role_id" = '${roleId}' order by id`;
  const response = await client.query(query);
  return response.rows;
}

async function markLessonComplete(client) {
  const query = `UPDATE "user_tag" SET "is_lesson_complete" = true WHERE "tag_type" = 'lesson'`;
  const response = await client.query(query);
  return response.rows;
}

async function fetchRoleIds(client) {
  const query = `SELECT id, title from "role"`;
  const response = await client.query(query);
  return response.rows;
}

async function assignHeartsAndSubscriptionId(client, roleId) {
  const query = `UPDATE "user"
  SET "heart" = 10, subscription_id = 1
  WHERE "role_id" = '${roleId}';`;
  const response = await client.query(query);
  return response.rows;
}

async function assignRoleId(roleMap, client) {
  const query = `UPDATE "user"
  SET "role_id" = CASE
          WHEN "role" = 'admin' THEN ${roleMap['admin']}
          WHEN "role" = 'user' THEN ${roleMap[CONSTANTS.ROLE_SRNA]}
      END
  ;`;
  const response = await client.query(query);
  return response.rows;
}

async function fetchUserTagData(user, client) {
  const query = `
  SELECT 
    t.title, ut.*
  FROM 
    user_tag ut 
  INNER JOIN tag t on ut.tag_id = t.id
  WHERE 
    ut.user_id = ${user.id} 
  AND 
    ut.tag_type = 'lesson' 
  ORDER BY 
    ut.tag_id`;
  const response = await client.query(query);
  return response.rows;
}

async function syncUser(user, roleMap, roleId, client) {
  await markLessonComplete(client);
  await assignHeartsAndSubscriptionId(client, roleId);
  await assignRoleId(roleMap, client);
  logger.info(
    `user ${user.id} all previous lessons marked is_lesson_complete = true`,
  );
  const userTagData = await fetchUserTagData(user, client);
  let cacheObj = {
    questions: [],
    progress: 100,
    totalQuestions: 8,
    answeredQuestions: 8,
    isSync: true,
  };
  for (let userTag of userTagData) {
    let lessonStr = CONSTANTS.CACHE_LESSON;
    if (userTag.title === 'Revised Lesson') {
      logger.info(
        `user ${user.id} its a revised lesson lessonId: ${userTag.tag_id}`,
      );
      lessonStr = CONSTANTS.CACHE_REVISED_LESSON;
      cacheObj.totalQuestions = 0;
      cacheObj.answeredQuestions = 0;
    }
    logger.info(
      `user ${user.id} creating lesson for cache with progress 100 lessonId: ${userTag.tag_id}`,
    );
    const lesson = await RedisCache.get(
      lessonStr,
      `${user.id}:${userTag.tag_id}`,
    );
    if (!lesson) {
      logger.info(
        `user ${user.id} inserting lesson in cache with progress 100 lessonId: ${userTag.tag_id}`,
      );
      RedisCache.set(lessonStr, `${user.id}:${userTag.tag_id}`, cacheObj);
    }
  }
}

const syncDatabase = async (params) => {
  const { client } = params;
  const pong = await RedisCache.ping();
  if (!pong) {
    throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
  }
  const srnaRole = await fetchSRNARoleId(client);
  const srnaRoleId = srnaRole?.id;
  const users = await fetchUsers(client, srnaRoleId);
  const roleIds = await fetchRoleIds(client);
  const roleMap = roleIds.reduce((acc, role) => {
    acc[role.title] = role.id;
    return acc;
  }, {});
  for (let user of users) {
    logger.info(`processing user ${user.id}`);
    await syncUser(user, roleMap, srnaRoleId, client);
    logger.info(`user ${user.id} data processed`);
  }
};

module.exports = { syncDatabase };
