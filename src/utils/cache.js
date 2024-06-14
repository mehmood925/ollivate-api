// Redis Utils
require('dotenv').config();
const cacheClient = require('async-redis');

console.log('************************************');

// const redisHost = process.env.REDIS_HOST;
// const redisUsername = process.env.REDIS_USERNAME;
// const redisPassword = process.env.REDIS_PASSWORD;
// const redisPort = process.env.REDIS_PORT;

// console.log(`> Redis Host: ${redisHost}`);
// const connectionString = `redis://${redisUsername}:${redisPassword}@${redisHost}:${redisPort}`

let client;
// if (redisUsername && redisPassword) {
//   console.log('* Using username and password to connect to redis...');
//   client = cacheClient.createClient({
//     url: connectionString,
//     tls: {},
//   });
// } else {
  console.log('* Using only host and port to connect to redis...');
  client = cacheClient.createClient({
    // host: redisHost,
    // port: redisPort,
  });
//}

client.on('error', (err) => {
  console.log(`Redis Error : ${err}`);
});

client.on('ready', () => {
  console.log('Redis connection successful');
});

console.log('************************************');
class RedisCache {
  static set(moduleName, key, value) {
    try {
      if (typeof value !== 'string') {
        client.set(moduleName + key, JSON.stringify(value));
      } else {
        client.set(moduleName + key, value);
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  static setWithExpiry(moduleName, key, value, seconds) {
    try {
      if (typeof value !== 'string') {
        client.set(moduleName + key, JSON.stringify(value), 'EX', seconds);
      } else {
        client.set(moduleName + key, value, 'EX', seconds);
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  static setWithOriginalExpiry(moduleName, key, value) {
    try {
      if (typeof value !== 'string') {
        client.set(moduleName + key, JSON.stringify(value), 'KEEPTTL');
      } else {
        client.set(moduleName + key, value, 'KEEPTTL');
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  static incrementWithOriginalExpiry(moduleName, key) {
    try {
      client.incr(moduleName + key);
      return true;
    } catch (error) {
      return false;
    }
  }

  static async get(moduleName, key) {
    try {
      return await client.get(moduleName + key);
    } catch (error) {
      return false;
    }
  }

  static async getTTl(moduleName, key) {
    try {
      return await client.ttl(moduleName + key);
    } catch (error) {
      return false;
    }
  }

  static async del(moduleName, key) {
    try {
      return JSON.parse(await client.del(moduleName + key));
    } catch (error) {
      return false;
    }
  }

  static async insertList(moduleName, key, list) {
    try {
      await client.rpush(`${moduleName}${key}`, list);
      return true;
    } catch (error) {
      return false;
    }
  }

  static async getList(moduleName, key) {
    try {
      return await client.lrange(moduleName + key, 0, -1);
    } catch (error) {
      return false;
    }
  }

  static async flushAll() {
    try {
      return JSON.parse(await client.flushdb());
    } catch (error) {
      return false;
    }
  }

  static async lPush(moduleName, key, value) {
    try {
      return await client.lpush(moduleName + key, value);
    } catch (error) {
      return false;
    }
  }

  static async lRem(moduleName, key, value) {
    try {
      return await client.lrem(moduleName + key, -1, value);
    } catch (error) {
      return false;
    }
  }

  static async hmset(tableName, uniqueValue, object, expireTime) {
    try {
      await client.hmset(tableName, uniqueValue, JSON.stringify(object));
      if (expireTime) await client.expire(tableName, +expireTime);

      return true;
    } catch (err) {
      return false;
    }
  }

  static async hget(tableName, uniqueValue) {
    try {
      const result = await client.hget(tableName, uniqueValue);
      return JSON.parse(result);
    } catch (err) {
      return false;
    }
  }

  static async hdel(moduleName, key) {
    const result = await client.hdel(moduleName, key);
    return result === 1;
  }

  static async ping() {
    const pingResult = await client.ping();

    return pingResult === 'PONG';
  }
}
module.exports = RedisCache;
