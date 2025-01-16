require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');
const { setRouter } = require('./routes/api');
const { globalErrorHandler } = require('./utils/response');
const { DashboardCron } = require('./crons/dashboard');
const { InactivityNotifications } = require('./crons/inactivityNotifications');
const { logger } = require('./utils/logger');
const { WebhookController } = require('./controllers/webhookController')

// require('../src/utils/cache');
// EXPRESS APP
const app = express();
app.server = http.createServer(app);

app.post('/test', (req, res) => {
  logger.info(`inside testing of webhook ${req.headers}` );
  res.send(200)
})
app.post('/api/v1/payment/webhook', bodyParser.raw({ type: 'application/json' }), WebhookController.handleStripeWebhook )

// BODY PARSER
app.use(bodyParser.urlencoded({ extended: false }));

// PARSE application/json
app.use(
  bodyParser.json({
    limit: `${process.env.BODYPARSER_LIMIT}kb`,
  }),
);



// CORS
app.use(
  cors({
    maxAge: process.env.CORS_MAX_AGE_SEC,
  }),
);

// SWAGGER UI
if (process.env.ENV === 'development') {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

// SET PUBLIC ROUTER
setRouter(app);

// GLOBAL ERROR LANDLER AS MIDDLEWARE
app.use((err, req, res, next) => globalErrorHandler(err, req, res, next));

// CRON JOBS
DashboardCron.updateDashboardData();
InactivityNotifications.processInactivityNotifications();

// EXPRESS APP SERVER
app.server.listen(process.env.PORT || 3000, () => {
  /* eslint-disable no-console */
  logger.info(
    `Started server on => http://localhost:${app.server.address().port}`,
  );
  logger.info(
    `Docs available on => http://localhost:${
      app.server.address().port
    }/api-docs`,
  );
});

module.exports = { app };
