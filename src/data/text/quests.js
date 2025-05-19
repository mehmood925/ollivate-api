const { CONSTANTS } = require('../../constant/constant');

require('dotenv').config();

const quests = [
  {
    title: 'Daily Explorer',
    label: 'Answer any x new questions',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_SRNA,
    is_repeatable: true,
  },
  {
    title: 'Focused Learner',
    label: 'Spend x minutes in lessons.',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_SRNA,
    is_repeatable: true,
  },
  {
    title: 'Master of Diversity',
    label: 'Complete x lesson from y topics',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_SRNA,
    is_repeatable: true,  
  },
  {
    title: 'Flawless Victory',
    label: 'Complete x lesson without any incorrect answers',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_SRNA,
    is_repeatable: true,
  },
  {
    title: 'Streak Master',
    label: 'Complete x days streak',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_SRNA,
    is_repeatable: true,
  },
  {
    title: 'Accuracy Streak Challenge',
    label: 'Answer x Questions Correctly In A Row',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: true,
  },
  {
    title: 'Consistency Champ',
    label: 'Play x Days in a Row',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: true,
  },
  {
    title: 'Diverse Knowledge Explorer',
    label: 'Complete x Lesson in y Topics',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: true,
  },
  {
    title: 'Daily XP Hustler',
    label: 'Earn x XP Today',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: true,
  },
  {
    title: 'CE Submission',
    label: 'Submit x CE credits',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: false,
  },
  {
    title: 'Flawless Victory',
    label: 'Complete x Lesson Without Any Incorrect Answers',
    reward_id: 'xp',
    type_id: 'daily',
    role: CONSTANTS.ROLE_CRNA,
    is_repeatable: true,
  }
];

const questStages = [
  {
    quest_id: 'Daily Explorer',
    title: 'Question Explorer',
    criteria: 'Answer any 10 new questions',
    reward_value: 250,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Seeker',
    criteria: 'Answer any 15 new questions',
    reward_value: 375,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Solver',
    criteria: 'Answer any 20 new questions',
    reward_value: 500,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Master',
    criteria: 'Answer any 25 new questions',
    reward_value: 625,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Daily Explorer',
    title: 'Question Conqueror',
    criteria: 'Answer any 30 new questions',
    reward_value: 750,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Focused Learner',
    title: 'Focused Learner',
    criteria: 'Spend 10 minutes in lessons',
    reward_value: 50,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Focused Learner',
    title: 'Diligent Learner',
    criteria: 'Spend 15 minutes in lessons',
    reward_value: 75,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Focused Learner',
    title: 'Engaged Learner',
    criteria: 'Spend 20 minutes in lessons',
    reward_value: 100,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Focused Learner',
    title: 'Committed Learner',
    criteria: 'Spend 25 minutes in lessons',
    reward_value: 125,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Focused Learner',
    title: 'Dedicated Learner',
    criteria: 'Spend 30 minutes in lessons',
    reward_value: 150,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Climber',
    criteria: 'Complete 1 lesson from 2 topics',
    reward_value: 400,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Sprinter',
    criteria: 'Complete 2 lesson from 2 topics',
    reward_value: 800,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Jumper',
    criteria: 'Complete 3 lesson from 2 topics',
    reward_value: 1200,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Leaper',
    criteria: 'Complete 4 lesson from 2 topics',
    reward_value: 1600,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Master of Diversity',
    title: 'Dual Topic Rocket',
    criteria: 'Complete 5 lesson from 2 topics',
    reward_value: 2000,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Start',
    criteria: 'Complete 1 lesson without any incorrect answers',
    reward_value: 200,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Progress',
    criteria: 'Complete 2 lesson without any incorrect answers',
    reward_value: 400,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Momentum',
    criteria: 'Complete 3 lesson without any incorrect answers',
    reward_value: 600,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Streak',
    criteria: 'Complete 4 lesson without any incorrect answers',
    reward_value: 800,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory',
    criteria: 'Complete 5 lesson without any incorrect answers',
    reward_value: 1000,
    duration: 1,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Streak Master',
    title: '3-Day Streak Starter',
    criteria: 'Complete 3 days streak',
    reward_value: 150,
    duration: 3,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Streak Master',
    title: '6-Day Streak Sustainer',
    criteria: 'Complete 6 days streak',
    reward_value: 300,
    duration: 6,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Streak Master',
    title: '9-Day Streak Striver',
    criteria: 'Complete 9 days streak',
    reward_value: 450,
    duration: 9,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Streak Master',
    title: '12-Day Streak Champion',
    criteria: 'Complete 12 days streak',
    reward_value: 600,
    duration: 12,
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Streak Master',
    title: '15-Day Streak Master',
    criteria: 'Complete 15 days streak',
    reward_value: 750,
    duration: 15, 
    role: CONSTANTS.ROLE_SRNA
  },
  {
    quest_id: 'Accuracy Streak Challenge',
    title: 'Accuracy Streak Challenge - Tier 1',
    criteria: 'Answer 5 Questions Correctly In A Row',
    reward_value: 250,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Accuracy Streak Challenge',
    title: 'Accuracy Streak Challenge - Tier 2',
    criteria: 'Answer 10 Questions Correctly In A Row',
    reward_value: 500,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Accuracy Streak Challenge',
    title: 'Accuracy Streak Challenge - Tier 3',
    criteria: 'Answer 15 Questions Correctly In A Row',
    reward_value: 750,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Accuracy Streak Challenge',
    title: 'Accuracy Streak Challenge - Tier 4',
    criteria: 'Answer 20 Questions Correctly In A Row',
    reward_value: 1000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Accuracy Streak Challenge',
    title: 'Accuracy Streak Challenge - Tier 5',
    criteria: 'Answer 25 Questions Correctly In A Row',
    reward_value: 1500,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Consistency Champ',
    title: 'Consistency Champ – Tier 1',
    criteria: 'Play 2 Days in a Row',
    reward_value: 100,
    duration: 2,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Consistency Champ',
    title: 'Consistency Champ – Tier 2',
    criteria: 'Play 3 Days in a Row',
    reward_value: 150,
    duration: 3,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Consistency Champ',
    title: 'Consistency Champ – Tier 3',
    criteria: 'Play 4 Days in a Row',
    reward_value: 200,
    duration: 4,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Consistency Champ',
    title: 'Consistency Champ – Tier 4',
    criteria: 'Play 5 Days in a Row',
    reward_value: 250,
    duration: 5,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Consistency Champ',
    title: 'Consistency Champ – Tier 5',
    criteria: 'Play 6 Days in a Row',
    reward_value: 300,
    duration: 6,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Diverse Knowledge Explorer',
    title: 'Diverse Knowledge Explorer – Tier 1',
    criteria: 'Complete 1 Lesson in 2 Topics',
    reward_value: 100,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Diverse Knowledge Explorer',
    title: 'Diverse Knowledge Explorer – Tier 2',
    criteria: 'Complete 2 Lesson in 3 Topics',
    reward_value: 150,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Diverse Knowledge Explorer',
    title: 'Diverse Knowledge Explorer – Tier 3',
    criteria: 'Complete 3 Lesson in 5 Topics',
    reward_value: 200,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Diverse Knowledge Explorer',
    title: 'Diverse Knowledge Explorer – Tier 4',
    criteria: 'Complete All Lessons (4) in 3 Topics',
    reward_value: 250,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Diverse Knowledge Explorer',
    title: 'Diverse Knowledge Explorer – Tier 5',
    criteria: 'Complete All Lessons (4) in 5 Topics',
    reward_value: 300,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Daily XP Hustler',
    title: 'Daily XP Hustler – Tier 1',
    criteria: 'Earn 200 XP Today',
    reward_value: 100,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Daily XP Hustler',
    title: 'Daily XP Hustler – Tier 2',
    criteria: 'Earn 300 XP Today',
    reward_value: 150,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Daily XP Hustler',
    title: 'Daily XP Hustler – Tier 3',
    criteria: 'Earn 400 XP Today',
    reward_value: 200,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Daily XP Hustler',
    title: 'Daily XP Hustler – Tier 4',
    criteria: 'Earn 500 XP Today',
    reward_value: 250,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Daily XP Hustler',
    title: 'Daily XP Hustler – Tier 5',
    criteria: 'Earn 600 XP Today',
    reward_value: 300,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'CE Submission',
    title: 'CE Submission Mastery',
    criteria: 'Submit Your First CE',
    reward_value: 1000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'CE Submission',
    title: 'CE Explorer',
    criteria: 'Submit 3 CE credits',
    reward_value: 3000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'CE Submission',
    title: 'CE Contributor',
    criteria: 'Submit 5 CE credits',
    reward_value: 5000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'CE Submission',
    title: 'CE Enthusiast',
    criteria: 'Submit 10 CE credits',
    reward_value: 10000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'CE Submission',
    title: 'CE Completionist',
    criteria: 'Submit 20 CE credits',
    reward_value: 20000,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory – Tier 1',
    criteria: 'Complete 1 Lesson Without Any Incorrect Answers',
    reward_value: 100,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory – Tier 2',
    criteria: 'Complete 2 Lesson Without Any Incorrect Answers',
    reward_value: 150,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory – Tier 3',
    criteria: 'Complete 3 Lesson Without Any Incorrect Answers',
    reward_value: 200,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory – Tier 4',
    criteria: 'Complete 4 Lesson Without Any Incorrect Answers',
    reward_value: 250,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  },
  {
    quest_id: 'Flawless Victory',
    title: 'Flawless Victory – Tier 5',
    criteria: 'Complete 5 Lesson Without Any Incorrect Answers',
    reward_value: 500,
    duration: 1,
    role: CONSTANTS.ROLE_CRNA
  }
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
  {
    stage_id: 'Answer 5 Questions Correctly In A Row',
    action_item: 'x1',
    value: 5,
  },
  {
    stage_id: 'Answer 10 Questions Correctly In A Row',
    action_item: 'x1',
    value: 10,
  },
  {
    stage_id: 'Answer 15 Questions Correctly In A Row',
    action_item: 'x1',
    value: 15,
  },
  {
    stage_id: 'Answer 20 Questions Correctly In A Row',
    action_item: 'x1',
    value: 20,
  },
  {
    stage_id: 'Answer 25 Questions Correctly In A Row',
    action_item: 'x1',
    value: 25,
  },
  {
    stage_id: 'Play 2 Days in a Row',
    action_item: 'x1',
    value: 2,
  },
  {
    stage_id: 'Play 3 Days in a Row',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Play 4 Days in a Row',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Play 5 Days in a Row',
    action_item: 'x1',
    value: 5,
  },
  {
    stage_id: 'Play 6 Days in a Row',
    action_item: 'x1',
    value: 6,
  },
  {
    stage_id: 'Complete 1 Lesson in 2 Topics',
    action_item: 'x1',
    value: 1,
  },
  {
    stage_id: 'Complete 1 Lesson in 2 Topics',
    action_item: 'x2',
    value: 2,
  },
  {
    stage_id: 'Complete 2 Lesson in 3 Topics',
    action_item: 'x1',
    value: 2,
  },
  {
    stage_id: 'Complete 2 Lesson in 3 Topics',
    action_item: 'x2',
    value: 3,
  },
  {
    stage_id: 'Complete 3 Lesson in 5 Topics',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Complete 3 Lesson in 5 Topics',
    action_item: 'x2',
    value: 5,
  },
  {
    stage_id: 'Complete All Lessons (4) in 3 Topics',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Complete All Lessons (4) in 3 Topics',
    action_item: 'x2',
    value: 3,
  },
  {
    stage_id: 'Complete All Lessons (4) in 5 Topics',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Complete All Lessons (4) in 5 Topics',
    action_item: 'x2',
    value: 5,
  },
  {
    stage_id: 'Earn 200 XP Today',
    action_item: 'x1',
    value: 200,
  },
  {
    stage_id: 'Earn 300 XP Today',
    action_item: 'x1',
    value: 300,
  },
  {
    stage_id: 'Earn 400 XP Today',
    action_item: 'x1',
    value: 400,
  },
  {
    stage_id: 'Earn 500 XP Today',
    action_item: 'x1',
    value: 500,
  },
  {
    stage_id: 'Earn 600 XP Today',
    action_item: 'x1',
    value: 600,
  },
  {
    stage_id: 'Submit Your First CE',
    action_item: 'x1',
    value: 1,
  },
  {
    stage_id: 'Submit 3 CE credits',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Submit 5 CE credits',
    action_item: 'x1',
    value: 5,
  },
  {
    stage_id: 'Submit 10 CE credits',
    action_item: 'x1',
    value: 10,
  },
  {
    stage_id: 'Submit 20 CE credits',
    action_item: 'x1',
    value: 20,
  },
  {
    stage_id: 'Complete 1 Lesson Without Any Incorrect Answers',
    action_item: 'x1',
    value: 1,
  },
  {
    stage_id: 'Complete 2 Lesson Without Any Incorrect Answers',
    action_item: 'x1',
    value: 2,
  },
  {
    stage_id: 'Complete 3 Lesson Without Any Incorrect Answers',
    action_item: 'x1',
    value: 3,
  },
  {
    stage_id: 'Complete 4 Lesson Without Any Incorrect Answers',
    action_item: 'x1',
    value: 4,
  },
  {
    stage_id: 'Complete 5 Lesson Without Any Incorrect Answers',
    action_item: 'x1',
    value: 5,
  }
];

module.exports = { quests, questStages, stageValues };
