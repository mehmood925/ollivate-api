const express = require('express');
const userRouter = require('./user');
const refreshTokenRouter = require('./refreshToken');
const tagRouter = require('./tag');

const router = express.Router();
const setRouter = (app) => {
  app.use('/api/v1', router);
  router.use(`/`, refreshTokenRouter);
  router.use(`/user`, userRouter);
  router.use('/tag', tagRouter);
};

module.exports = { setRouter };
