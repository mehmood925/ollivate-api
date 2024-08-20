const shuffleList = (data) => {
  data.sort(() => Math.random() - 0.5);
};

module.exports = { shuffleList };
