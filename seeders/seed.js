require('dotenv').config();
const { Pool } = require('pg');
const ERROR_CODES = require('../src/constant/error-messages');
const CustomError = require('../src/utils/error');
const { seedAdmin } = require('./admin');
const { seedTag } = require('./updatedTagSeeder');
const { seedTagv2 } = require('./tagSeederv2');
const { seedIcons } = require('./seedIcons');
const { seedAbbreviations } = require('./tagAbbreviation');
const { seedRewards } = require('./rewards');
const { seedQuestTypes } = require('./questTypes');
const { seedQuests } = require('./quests');
const { seedQuestStages } = require('./questStages');
const { seedStageValues } = require('./stageValues');
const { seedNotifications } = require('./notifications');
const { seedNotificationsData } = require('./notificationsData');
const { seedDomainOrder } = require('./domainOrder');
const { seedGateways } = require("./gateways");
const { seedSubscriptionsFromGateways } = require("./subscriptions");
const { seedPackagesFromGateways } = require("./packages");
const { seedTutorialImages } = require("./tutorialImages");
const { seedPermission } = require("./permission")
const { seedRole } = require("./role")
const { seedRolePermission } = require('./rolePermission')
const { seedSubsPermission } = require('./subscriptionPermission')
const { seedSchools } = require('./schools');
const { mobileSubscriptionsProducts } = require('./mobileSubscriptionProducts')
const { userUUIDs } = require('./userUUIDs');
const { wikimediaImages } = require('./wikimediaImagesSeeder')
const { resetDefaultUserSubscriptions } = require('./resetDefaultUserSubscriptions');
const { seedIosPackageIds } = require('./mobilePackage');
const { seedCrnaTags } = require('./seedCrnaTags');
const { seedPreExams } = require('./pre-exams');
const { seedEvaluationFormStaticQuestions } = require('./EvaluationFromStaticQuestions');
const { logger } = require('../src/utils/logger');
const { addCRNATopicContent } = require('./crnaTopicContent');
const { seedFeedbackLevels } = require('./crnaFeedbackNode');
const { seedCECredits } = require('./ce-credits');
const { seedOfferCodes } = require('./offerCodes');
const { seedCouponsAndPromoCodes } = require('./couponAndPromotion');
const { updateStripeCustomerPrices } = require('./updateStripeSubscriptionPrices');
const { seedDailyQuestionNotification } = require('./seedDailyQuestionNotification');


const seedQuestions = async () => {
  try {
    const client = new Pool({
      dialect: 'postgres',
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      port: 5432,
      ssl: {
        rejectUnauthorized: false, // for self-signed certs; be careful in production
      },
    });
    const createdAt = new Date();
    await seedPermission({client})
    // await seedRole({client})
    // await seedAdmin({ client });
    // await seedIcons({ client, createdAt });
    // await seedTag({ client, createdAt }) // always comment it
    // await seedTagv2({ client, createdAt }); // always comment it
    // await seedAbbreviations({ client, createdAt });
    // await seedRewards({ client });
    // await seedQuestTypes({ client });
    // await seedQuests({ client });
    // await seedQuestStages({ client });
    // await seedStageValues({ client });
    // await seedNotifications({ client });
    // await seedNotificationsData({ client });
    // await seedDomainOrder({ client });
    // await seedGateways({client});
    // await seedSubscriptionsFromGateways({client});
    // // await seedTutorialImages({client});
    await seedSubsPermission({client})
    await seedRolePermission({client})
    // await seedSchools({client})
    // await mobileSubscriptionsProducts({ client })
    // await userUUIDs({ client });
    // await wikimediaImages({ client });
    // await resetDefaultUserSubscriptions({ client });
    // await seedPackagesFromGateways({client});
    // await seedIosPackageIds( { client } );
    // await seedCrnaTags( { client } ); // does not need to comment as it wont duplicate
    // await addCRNATopicContent({client})
    // await seedPreExams({ client });
    // await seedFeedbackLevels({client})
    // await seedEvaluationFormStaticQuestions({ client });
    // await seedCECredits({client})
    // await seedOfferCodes({ client })
    // await seedCouponsAndPromoCodes({client});
    await seedDailyQuestionNotification({client});
    client.end();
  } catch (e) {
    logger.error(e);
    logger.error(e.message);
    throw new CustomError(ERROR_CODES.ERROR_SEEDING_DATA);
  }
};

seedQuestions();
