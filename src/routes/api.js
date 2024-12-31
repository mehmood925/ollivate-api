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
const subscriptions = require('./subscriptions');
const paymentsRouter = require('./paymentCreation');
const subscriptionRouter = require('./subscriptions');
const permissionRouter = require('./permission');
const { responseHandler } = require('../utils/response');
const errorMessages = require('../constant/error-messages');

const router = express.Router();
const setRouter = (app) => {
  app.use('/api/v1', router);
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
  router.use('/permission', permissionRouter);
  app.use('/', (req, res) =>
    responseHandler({
      code: 400,
      message: errorMessages.ROUTE_NOT_FOUND.message,
      response: res,
    }),
  );
};

module.exports = { setRouter };
