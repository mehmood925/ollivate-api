require('dotenv').config();

const quests = () => [
  {
    title: 'Daily Explorer',
    label: 'Answer any x new questions',
    reward_id: 'xp',
    type_id: 'daily',
    expires_in: 100,
    is_active: true,
    stages: {}
  },
  {
    title: 'weekly',
  },
  {
    title: 'monthly',
  },

];

module.exports = { quests };
