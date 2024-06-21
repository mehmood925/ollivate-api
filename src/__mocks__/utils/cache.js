const RedisCache = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    setWithExpiry: jest.fn(),
    incrementWithOriginalExpiry: jest.fn(),
    ping: jest.fn(),
  };
  module.exports = RedisCache;