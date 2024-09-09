const crypto = require('crypto');

function generateCryptoRandom() {
  const buffer = crypto.randomBytes(4);
  const randomNumber = buffer.readUInt32BE(0);
  return randomNumber / 0xFFFFFFFF;
}

const shuffleList = (data) => {
  data.sort(() => generateCryptoRandom() - 0.5);
};

module.exports = { shuffleList };
