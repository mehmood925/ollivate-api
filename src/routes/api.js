const express = require('express');
const userRouter = require('./user');
const refreshTokenRouter = require('./refreshToken');
const tagRouter = require('./tag');
const userTagRouter = require('./userTag');
const userResponseRouter = require('./userResponse');
const leaderboardRouter = require('./leaderboard');
const uploadHistoryRouter = require('./uploadHistory');
const dashboardRouter = require('./dashboard');
const userNotesRouter = require('./userNotes');
const userStarredRouter = require('./userStarred');
const subscriptionRouter = require('./subscriptions');
const paymentsRouter = require('./paymentCreation');
const permissionRouter = require('./permission');
const examRouter = require("./exam");
const roleRouter = require('./role');
const schoolRouter = require('./school')
const webhookRouter = require('./webHook');
const streakHistoryRouter = require('./streakHistory');
const packageRouter = require('./packages');
const aanaRouter = require('./aana');
const evaluationFormRouter = require('./evaluationForm');
const offerCodeRouter = require('./offerCode');
const fcmRouter = require('./fcm');

const router = express.Router();
const setRouter = (app) => {
  router.get('/health', (req, res) => res.status(200).send('OK'));
  app.get('/health', (req, res) => res.status(200).send('OK'));
  
  router.use(`/`, refreshTokenRouter);
  router.use(`/user`, userRouter);
  router.use('/tag', tagRouter);
  router.use('/userTag', userTagRouter);
  router.use('/userResponse', userResponseRouter);
  router.use('/leaderboard', leaderboardRouter);
  router.use('/uploadHistory', uploadHistoryRouter);
  router.use('/dashboard', dashboardRouter);
  router.use('/userNote', userNotesRouter);
  router.use('/userStarred', userStarredRouter);
  router.use('/subscrtiptions', subscriptionRouter);
  router.use('/payment', paymentsRouter);
  router.use('/examBuilder', examRouter);
  router.use('/permission', permissionRouter)
  router.use('/role', roleRouter)
  router.use('/school', schoolRouter)
  router.use('/webhook', webhookRouter);
  router.use('/streakHistory', streakHistoryRouter);
  router.use('/package', packageRouter);
  router.use('/aana', aanaRouter);
  router.use('/evaluation', evaluationFormRouter);
  router.use('/offerCode', offerCodeRouter);
  router.use('/fcm', fcmRouter);
  
  app.use('/api/v1', router);

  app.get('/', (req, res) => res.send('ok'));


};

module.exports = { setRouter };