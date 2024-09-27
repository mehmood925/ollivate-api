require('dotenv').config();

const questTypes = [
  {
    title: 'daily',
    days: 1,
  },
  {
    title: 'weekly',
    days: 7,
  },
  {
    title: 'bi-monthly',
    days: 15,
  },
  {
    title: 'monthly',
    days: 30,
  },

];

module.exports = { questTypes };
