require('dotenv').config();
const AWSXRay = require('aws-xray-sdk');
const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const swaggerUi = require('swagger-ui-express');
const helmet = require("helmet")
const AWS = AWSXRay.captureAWS(require('aws-sdk'));
const swaggerDocument = require('./swagger.json');
const { setRouter } = require('./routes/api');
const { globalErrorHandler } = require('./utils/response');
// const { DashboardCron } = require('./crons/dashboard');
const { InactivityNotifications } = require('./crons/inactivityNotifications');
const { logger } = require('./utils/logger');
const { WebhookController } = require('./controllers/webhookController');
const errorMessages = require('./constant/error-messages');;
const { CeSubmissionCron } = require('./crons/ce-submission/ce-submission');

// require('../src/utils/cache');
// EXPRESS APP
const app = express();
app.server = http.createServer(app);

app.post('/api/v1/payment/webhook', bodyParser.raw({ type: 'application/json' }), WebhookController.handleStripeWebhook )
// Helmet middleware
// app.use(
//   helmet({
//     frameguard: { action: 'deny' }, // Sets X-Frame-Options: DENY
//     contentSecurityPolicy: {
//       directives: {
//         defaultSrc: ["'self'"],
//         frameAncestors: ["'none'"], // CSP iframe protection
//       },
//     },
//   })
// );


// BODY PARSER
app.use(bodyParser.urlencoded({ extended: false }));

// PARSE application/json
app.use(
  bodyParser.json({
    limit: `${process.env.BODYPARSER_LIMIT}kb`,
  }),
);


// CORS
// app.use((req, res, next) => {
//   const agent = req.headers['user-agent'] || '';
//   const isMobile = /Mobile|Android|iP(hone|od|ad)/i.test(agent);
//   const allowedOrigins = [process.env.REACT_APP_URL];

//   const corsOptions = {
//     origin: (origin, callback) => {
//       if (isMobile) {
//         return callback(null, true); // allow mobile app
//       }

//       if (!origin || allowedOrigins.includes(origin)) {
//         return callback(null, true); // allow listed domains
//       }

//       return callback(new Error(errorMessages.CORS_ERROR.message));
//     },
//     maxAge: process.env.CORS_MAX_AGE_SEC || 86400,
//   };
//   cors(corsOptions)(req, res, next);
// });

app.use(
  cors({
    maxAge: process.env.CORS_MAX_AGE_SEC,
  }),
);

// SWAGGER UI
if (process.env.ENV === 'development') {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

// SET X-RAY
app.use(AWSXRay.express.openSegment('Ollivate'));

// SET PUBLIC ROUTER
setRouter(app);

// GLOBAL ERROR LANDLER AS MIDDLEWARE
app.use((err, req, res, next) => globalErrorHandler(err, req, res, next));

app.use(AWSXRay.express.closeSegment());

// CRON JOBS
// DashboardCron.updateDashboardData();
InactivityNotifications.processInactivityNotifications();
CeSubmissionCron.scheduleCeSubmissionProcessing()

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
