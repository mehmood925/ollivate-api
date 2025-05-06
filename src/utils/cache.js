require('dotenv').config();
const { createClient } = require('redis');
const { logger } = require('./logger');
const genericPool = require('generic-pool');

const redisHost = process.env.REDIS_HOST;
const redisPassword = process.env.REDIS_PASSWORD;
const redisPort = process.env.REDIS_PORT;

logger.info(`> Redis Host: ${redisHost}`);

// Redis client configuration
const redisConfig = {
  socket: {
    host: redisHost,
    port: redisPort,
    // connectTimeout: 30000, // 30 seconds timeout
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        logger.error('Redis max retries reached. Giving up...');
        return new Error('Redis max retries reached');
      }
      return Math.min(retries * 100, 3000); // Exponential backoff
    }
  },
  password: process.env.ENV === 'development' ? redisPassword : undefined,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  retryStrategy: (retries) => {
    if (retries > 10) {
      return new Error('Redis max retries reached');
    }
    return Math.min(retries * 100, 3000);
  }
};

// Create Redis connection pool
const factory = {
  create: async () => {
    const client = createClient(redisConfig);
    client.on('error', (err) => {
      logger.error('Redis Client Error:', err);
    });
    await client.connect();
    return client;
  },
  destroy: async (client) => {
    await client.quit();
  },
  validate: async (client) => {
    try {
      // Check if the client is connected and can execute commands
      const pong = await client.ping();
      return pong === 'PONG';
    } catch (error) {
      logger.error('Redis connection validation failed:', error);
      return false;
    }
  }
};

const pool = genericPool.createPool(factory, {
  max: 10, // maximum size of the pool
  min: 2,  // minimum size of the pool
  idleTimeoutMillis: 30000, // how long a resource can be idle before being removed
  acquireTimeoutMillis: 10000, // how long to wait for a resource to be acquired
  maxWaitingClients: 50, // maximum number of queued requests
  testOnBorrow: true, // validate resource before borrowing
  autostart: true, // start the pool immediately
  evictionRunIntervalMillis: 1000, // how often to run eviction checks
  numTestsPerEvictionRun: 3, // number of resources to check each eviction run
  softIdleTimeoutMillis: -1, // soft idle timeout
  fifo: true // first in first out
});

// Ensure connection is established before proceeding
const ensureConnection = async () => {
  try {
    const client = await pool.acquire();
    // Validate the connection
    const isValid = await factory.validate(client);
    if (!isValid) {
      await pool.release(client);
      throw new Error('Invalid Redis connection');
    }
    return client;
  } catch (error) {
    logger.error('Failed to acquire Redis connection:', error);
    throw error;
  }
};

class RedisCache {
  static async set(moduleName, key, value) {
    let client;
    try {
      client = await ensureConnection();
      const val = typeof value === 'string' ? value : JSON.stringify(value);
      await client.set(`${moduleName}${key}`, val);
      return true;
    } catch (error) {
      logger.error('Redis set error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async setWithExpiry(moduleName, key, value, seconds) {
    let client;
    try {
      client = await ensureConnection();
      const val = typeof value === 'string' ? value : JSON.stringify(value);
      await client.set(`${moduleName}${key}`, val, {
        EX: parseInt(seconds),
      });
      return true;
    } catch (error) {
      logger.error('Redis setWithExpiry error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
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
    let client;
    try {
      client = await ensureConnection();
      const result = await client.get(`${moduleName}${key}`);
      return result;
    } catch (error) {
      logger.error('Redis get error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async getTTl(moduleName, key) {
    let client;
    try {
      client = await ensureConnection();
      return await client.ttl(`${moduleName}${key}`);
    } catch (error) {
      logger.error('Redis getTTl error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async del(moduleName, key) {
    let client;
    try {
      client = await ensureConnection();
      return await client.del(`${moduleName}${key}`);
    } catch (error) {
      logger.error('Redis del error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async insertList(moduleName, key, list) {
    let client;
    try {
      client = await ensureConnection();
      await client.rPush(`${moduleName}${key}`, list);
      return true;
    } catch (error) {
      logger.error('Redis insertList error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async getList(moduleName, key) {
    let client;
    try {
      client = await ensureConnection();
      return await client.lRange(`${moduleName}${key}`, 0, -1);
    } catch (error) {
      logger.error('Redis getList error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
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
    let client;
    try {
      client = await ensureConnection();
      return await client.ping();
    } catch (error) {
      logger.error('Redis ping error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  static async mget(moduleName, keys = []) {
    let client;
    try {
      if (!Array.isArray(keys) || keys.length === 0) return [];
      client = await ensureConnection();
      const fullKeys = keys.map(key => `${moduleName}:${key}`);
      return await client.mGet(fullKeys);
    } catch (error) {
      logger.error('Redis mget error:', error);
      throw error;
    } finally {
      if (client) {
        await pool.release(client);
      }
    }
  }

  // Add method to get pool status
  static async getPoolStatus() {
    return {
      size: pool.size,
      available: pool.available,
      borrowed: pool.borrowed,
      pending: pool.pending,
      max: pool.max,
      min: pool.min
    };
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  try {
    await pool.drain();
    await pool.clear();
    process.exit(0);
  } catch (error) {
    logger.error('Error during pool shutdown:', error);
    process.exit(1);
  }
});

module.exports = RedisCache;
