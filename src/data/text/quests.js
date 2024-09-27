require('dotenv').config();

const quests = [
  {
    title: 'Daily Explorer',
    label: 'Answer any x new questions',
    reward_id: 'xp',
    type_id: 'daily',
    stages: {
      stage1: {
        label: 'Question Explorer',
        x_action_count: 10,
        reward_value: 250,
      },
      stage2: {
        label: 'Question Seeker',
        x_action_count: 15,
        reward_value: 375,
      },
      stage3: {
        label: 'Question Solver',
        x_action_count: 20,
        reward_value: 500,
      },
      stage4: {
        label: 'Question Master',
        x_action_count: 25,
        reward_value: 625,
      },
      stage5: {
        label: 'Question Conqueror',
        x_action_count: 30,
        reward_value: 750,
      },
    },
  },
  {
    title: 'Focused Learner',
    label: 'Spend x minutes in lessons.',
    reward_id: 'xp',
    type_id: 'daily',
    stages: {
      stage1: {
        label: 'Focused Learner',
        x_action_count: 10,
        reward_value: 50,
      },
      stage2: {
        label: 'Diligent Learner',
        x_action_count: 15,
        reward_value: 75,
      },
      stage3: {
        label: 'Engaged Learner',
        x_action_count: 20,
        reward_value: 100,
      },
      stage4: {
        label: 'Committed Learner',
        x_action_count: 25,
        reward_value: 125,
      },
      stage5: {
        label: 'Dedicated Learner',
        x_action_count: 30,
        reward_value: 150,
      },
    },
  },
  {
    title: 'Master of Diversity',
    label: 'Complete x lesson from y topics',
    reward_id: 'xp',
    type_id: 'daily',
    stages: {
      stage1: {
        label: 'Dual Topic Climber',
        x_action_count: 1,
        y_action_count: 2,
        reward_value: 400,
      },
      stage2: {
        label: 'Dual Topic Sprinter',
        x_action_count: 2,
        y_action_count: 2,
        reward_value: 800,
      },
      stage3: {
        label: 'Dual Topic Jumper',
        x_action_count: 3,
        y_action_count: 2,
        reward_value: 1200,
      },
      stage4: {
        label: 'Dual Topic Leaper',
        x_action_count: 4,
        y_action_count: 2,
        reward_value: 1600,
      },
      stage5: {
        label: 'Dual Topic Rocket',
        x_action_count: 5,
        y_action_count: 2,
        reward_value: 2000,
      },
    },
  },
  {
    title: 'Flawless Victory',
    label: 'Complete x lesson without any incorrect answers',
    reward_id: 'xp',
    type_id: 'daily',
    stages: {
      stage1: {
        label: 'Flawless Start',
        x_action_count: 1,
        reward_value: 200,
      },
      stage2: {
        label: 'Flawless Progress',
        x_action_count: 2,
        reward_value: 400,
      },
      stage3: {
        label: 'Flawless Momentum',
        x_action_count: 3,
        reward_value: 600,
      },
      stage4: {
        label: 'Flawless Streak',
        x_action_count: 4,
        reward_value: 800,
      },
      stage5: {
        label: 'Flawless Victory',
        x_action_count: 5,
        reward_value: 1000,
      },
    },
  },
  {
    title: 'Streak Master',
    label: 'Complete x days streak',
    reward_id: 'xp',
    type_id: 'bi-monthly',
    stages: {
      stage1: {
        label: '3-Day Streak Starter',
        x_action_count: 3,
        reward_value: 150,
      },
      stage2: {
        label: '6-Day Streak Sustainer',
        x_action_count: 6,
        reward_value: 300,
      },
      stage3: {
        label: '9-Day Streak Striver',
        x_action_count: 9,
        reward_value: 450,
      },
      stage4: {
        label: '12-Day Streak Champion',
        x_action_count: 12,
        reward_value: 600,
      },
      stage5: {
        label: '15-Day Streak Master',
        x_action_count: 15,
        reward_value: 750,
      },
    },
  },
];

module.exports = { quests };
