require('dotenv').config();
const { createClient } = require('redis');
const { logger } = require('./logger');

const redisHost = process.env.REDIS_HOST;
const redisPassword = process.env.REDIS_PASSWORD;
const redisPort = process.env.REDIS_PORT;

logger.info(`> Redis Configuration:
  Host: ${redisHost}
  Port: ${redisPort}
  Environment: ${process.env.ENV}
  Password Set: ${!!redisPassword}
`);

const redisOptions = {
  socket: {
    host: redisHost,
    port: redisPort,
    
  },
};

if (process.env.ENV === 'development') {
  redisOptions.password = redisPassword;
  redisOptions.username = process.env.REDIS_USERNAME
} 

const client = createClient(redisOptions);

client.on('error', (err) => {
  logger.error('Redis Client Error:', err);
  logger.error('Redis Error Details:', {
    code: err.code,
    message: err.message,
    stack: err.stack
  });
});

client.on('connect', () => {
  logger.info('Connecting to Redis...');
});

client.on('ready', () => {
  logger.info('Redis connection successful');
});

client.connect(); // returns a promise — don't await here to avoid blocking

class RedisCache {
  static async set(moduleName, key, value) {
    try {
      const val = typeof value === 'string' ? value : JSON.stringify(value);
      await client.set(`${moduleName}${key}`, val);
      return true;
    } catch (error) {
      logger.error('Redis set error:', error);
      return false;
    }
  }

  static async setWithExpiry(moduleName, key, value, seconds) {
    try {
      const val = typeof value === 'string' ? value : JSON.stringify(value);
      await client.set(`${moduleName}${key}`, val, {
        EX: parseInt(seconds),
      });
      return true;
    } catch (error) {
      logger.error('Redis setWithExpiry error:', error);
      return false;
    }
  }

  static async setWithOriginalExpiry(moduleName, key, value) {
    try {
      const val = typeof value === 'string' ? value : JSON.stringify(value);
      await client.set(`${moduleName}${key}`, val, {
        KEEPTTL: true,
      });
      return true;
    } catch (error) {
      logger.error('Redis setWithOriginalExpiry error:', error);
      return false;
    }
  }

  static async incrementWithOriginalExpiry(moduleName, key) {
    try {
      await client.incr(`${moduleName}${key}`);
      return true;
    } catch (error) {
      logger.error('Redis incrementWithOriginalExpiry error:', error);
      return false;
    }
  }

  static async get(moduleName, key) {
    try {
      return await client.get(`${moduleName}${key}`);
    } catch (error) {
      logger.error('Redis get error:', error);
      return false;
    }
  }

  static async getTTl(moduleName, key) {
    try {
      return await client.ttl(`${moduleName}${key}`);
    } catch (error) {
      logger.error('Redis getTTl error:', error);
      return false;
    }
  }

  static async del(moduleName, key) {
    try {
      return await client.del(`${moduleName}${key}`);
    } catch (error) {
      logger.error('Redis del error:', error);
      return false;
    }
  }

  static async insertList(moduleName, key, list) {
    try {
      await client.rPush(`${moduleName}${key}`, list);
      return true;
    } catch (error) {
      logger.error('Redis insertList error:', error);
      return false;
    }
  }

  static async getList(moduleName, key) {
    try {
      return await client.lRange(`${moduleName}${key}`, 0, -1);
    } catch (error) {
      logger.error('Redis getList error:', error);
      return false;
    }
  }

  static async getListWithModuleStart(moduleName, key = '') {
    try {
      if (key) {
        return await client.get(`${moduleName}${key}`);
      }

      const pattern = `${moduleName}*`;
      const keys = [];
      let cursor = "0";
      do {
        const reply = await client.scan(cursor, {
          MATCH: pattern,
          COUNT: 100,
        });
        cursor = reply.cursor
        keys.push(...reply.keys);
      } while (cursor !== "0");

      if (keys.length > 0) {
        return await client.mGet(keys);
      } else {
        return [];
      }
    } catch (error) {
      logger.error('Redis getListWithModuleStart error:', error);
      return false;
    }
  }

  static async flushAll() {
    try {
      await client.flushDb();
      return true;
    } catch (error) {
      logger.error('Redis flushAll error:', error);
      return false;
    }
  }

  static async lPush(moduleName, key, value) {
    try {
      return await client.lPush(`${moduleName}${key}`, value);
    } catch (error) {
      logger.error('Redis lPush error:', error);
      return false;
    }
  }

  static async lRem(moduleName, key, value) {
    try {
      return await client.lRem(`${moduleName}${key}`, -1, value);
    } catch (error) {
      logger.error('Redis lRem error:', error);
      return false;
    }
  }

  static async hmset(tableName, uniqueValue, object, expireTime) {
    try {
      await client.hSet(tableName, uniqueValue, JSON.stringify(object));
      if (expireTime) {
        await client.expire(tableName, parseInt(expireTime));
      }
      return true;
    } catch (error) {
      logger.error('Redis hmset error:', error);
      return false;
    }
  }

  static async hget(tableName, uniqueValue) {
    try {
      const result = await client.hGet(tableName, uniqueValue);
      return result ? JSON.parse(result) : null;
    } catch (error) {
      logger.error('Redis hget error:', error);
      return false;
    }
  }

  static async hdel(moduleName, key) {
    try {
      const result = await client.hDel(moduleName, key);
      return result === 1;
    } catch (error) {
      logger.error('Redis hdel error:', error);
      return false;
    }
  }

  static async ping() {
    try {
      return await client.ping();
    } catch (error) {
      logger.error('Redis ping error:', error);
      return false;
    }
  }

  static async mget(moduleName, keys = []) {
    try {
      if (!Array.isArray(keys) || keys.length === 0) return [];
      const fullKeys = keys.map(key => `${moduleName}:${key}`);
      return await client.mGet(fullKeys);
    } catch (error) {
      logger.error('Redis mget error:', error);
      return [];
    }
  }
}

module.exports = RedisCache;
