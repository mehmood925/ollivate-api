require('dotenv').config();

const quests = [
  {
    title: 'Daily Explorer',
    label: 'Answer any x new questions',
    reward_id: 'xp',
    type_id: 'daily',
  },
  {
    title: 'Focused Learner',
    label: 'Spend x minutes in lessons.',
    reward_id: 'xp',
    type_id: 'daily',
  },
  {
    title: 'Master of Diversity',
    label: 'Complete x lesson from y topics',
    reward_id: 'xp',
    type_id: 'daily',
  },
  {
    title: 'Flawless Victory',
    label: 'Complete x lesson without any incorrect answers',
    reward_id: 'xp',
    type_id: 'daily',
  },
  {
    title: 'Streak Master',
    label: 'Complete x days streak',
    reward_id: 'xp',
    type_id: 'daily',
  },
];

const questStages = [
  {
    quest_id: 'Daily Explorer',
    title: 'Question Explorer',
    criteria: 'Answer any 10 new questions',
    reward_value: 250,
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Seeker',
    criteria: 'Answer any 15 new questions',
    reward_value: 375,
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Solver',
    criteria: 'Answer any 20 new questions',
    reward_value: 500,
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Master',
    criteria: 'Answer any 25 new questions',
    reward_value: 625,
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Conqueror',
    criteria: 'Answer any 30 new questions',
    reward_value: 750,
  },
  {
    quest_id: 'Focused Learner',
    title: 'Focused Learner',
    criteria: 'Spend 10 minutes in lessons',
    reward_value: 50,
  },
  {
    quest_id: 'Focused Learner',
    title: 'Diligent Learner',
    criteria: 'Spend 15 minutes in lessons',
    reward_value: 75,
  },
  {
    quest_id: 'Focused Learner',
    title: 'Engaged Learner',
    criteria: 'Spend 20 minutes in lessons',
    reward_value: 100,
  },
  {
    quest_id: 'Focused Learner',
    title: 'Committed Learner',
    criteria: 'Spend 25 minutes in lessons',
    reward_value: 125,
  },
  {
    quest_id: 'Focused Learner',
    title: 'Dedicated Learner',
    criteria: 'Spend 30 minutes in lessons',
    reward_value: 150,
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Climber',
    criteria: 'Complete 1 lesson from 2 topics',
    reward_value: 400,
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Sprinter',
    criteria: 'Complete 2 lesson from 2 topics',
    reward_value: 800,
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Jumper',
    criteria: 'Complete 3 lesson from 2 topics',
    reward_value: 1200,
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Leaper',
    criteria: 'Complete 4 lesson from 2 topics',
    reward_value: 1600,
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Rocket',
    criteria: 'Complete 5 lesson from 2 topics',
    reward_value: 2000,
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Start',
    criteria: 'Complete 1 lesson without any incorrect answers',
    reward_value: 200,
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Progress',
    criteria: 'Complete 2 lesson without any incorrect answers',
    reward_value: 400,
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Momentum',
    criteria: 'Complete 3 lesson without any incorrect answers',
    reward_value: 600,
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Streak',
    criteria: 'Complete 4 lesson without any incorrect answers',
    reward_value: 800,
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory',
    criteria: 'Complete 5 lesson without any incorrect answers',
    reward_value: 1000,
  },
  {
    quest_id: 'Streak Master',
    title: 'Flawless Victory',
    criteria: 'Complete 5 lesson without any incorrect answers',
    reward_value: 1000,
  },
  {
    quest_id: 'Streak Master',
    title: '3-Day Streak Starter',
    criteria: 'Complete 3 days streak',
    reward_value: 150,
  },
  {
    quest_id: 'Streak Master',
    title: '6-Day Streak Sustainer',
    criteria: 'Complete 6 days streak',
    reward_value: 300,
  },
  {
    quest_id: 'Streak Master',
    title: '9-Day Streak Striver',
    criteria: 'Complete 9 days streak',
    reward_value: 450,
  },
  {
    quest_id: 'Streak Master',
    title: '12-Day Streak Champion',
    criteria: 'Complete 12 days streak',
    reward_value: 600,
  },
  {
    quest_id: 'Streak Master',
    title: '15-Day Streak Master',
    criteria: 'Complete 15 days streak',
    reward_value: 750,
  },
];

const stageValues = [
  {
    stage_id: 'Answer any 10 new questions',
    action_item: 'x1',
    value: 10,
  },
  {
    stage_id: 'Answer any 15 new questions',
    action_item: 'x1',
    value: 15,
  },
  {
    stage_id: 'Answer any 20 new questions',
    action_item: 'x1',
    value: 20,
  },
  {
    stage_id: 'Answer any 25 new questions',
    action_item: 'x1',
    value: 25,
  },
  {
    stage_id: 'Answer any 30 new questions',
    action_item: 'x1',
    value: 30,
  },
  {
    stage_id: 'Spend 10 minutes in lessons',
    action_item: 'x1',
    value: 10,
  },
  {
    stage_id: 'Spend 15 minutes in lessons',
    action_item: 'x1',
    value: 15,
  },
  {
    stage_id: 'Spend 20 minutes in lessons',
    action_item: 'x1',
    value: 20,
  },
  {
    stage_id: 'Spend 25 minutes in lessons',
    action_item: 'x1',
    value: 25,
  },
  {
    stage_id: 'Spend 30 minutes in lessons',
    action_item: 'x1',
    value: 30,
  },
  {
    stage_id: 'Complete 1 lesson from 2 topics',
    action_item: 'x1',
    value: 1,
  },
  {
    stage_id: 'Complete 1 lesson from 2 topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 2 lesson from 2 topics',
    action_item: 'x1',
    value: 2,
  },
  {
    stage_id: 'Complete 2 lesson from 2 topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 3 lesson from 2 topics',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Complete 3 lesson from 2 topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 4 lesson from 2 topics',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Complete 4 lesson from 2 topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 5 lesson from 2 topics',
    action_item: 'x1',
    value: 5,
  },
  {
    stage_id: 'Complete 5 lesson from 2 topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 1 lesson without any incorrect answers',
    action_item: 'x1',
    value: 1,
  },
  {
    stage_id: 'Complete 2 lesson without any incorrect answers',
    action_item: 'x1',
    value: 2,
  },
  {
    stage_id: 'Complete 3 lesson without any incorrect answers',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Complete 4 lesson without any incorrect answers',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Complete 5 lesson without any incorrect answers',
    action_item: 'x1',
    value: 5,
  },
  {
    stage_id: 'Complete 3 days streak',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Complete 6 days streak',
    action_item: 'x1',
    value: 6,
  },
  {
    stage_id: 'Complete 9 days streak',
    action_item: 'x1',
    value: 9,
  },
  {
    stage_id: 'Complete 12 days streak',
    action_item: 'x1',
    value: 12,
  },
  {
    stage_id: 'Complete 15 days streak',
    action_item: 'x1',
    value: 15,
  },
];

module.exports = { quests, questStages, stageValues };
