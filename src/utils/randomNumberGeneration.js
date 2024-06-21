const crypto = require('crypto');

const generateRandomCode = (length = 4) => {
  let code = '';
  for (let i = 0; i < length; i++) {
    const randomValue = crypto.randomBytes(1)[0] % 10;
    code += randomValue;
  }
  return code;
};

module.exports = { generateRandomCode };
