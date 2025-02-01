const { UserSubscriptionDal } = require("../dal/userSubscriptionDal");
const { CONSTANTS } = require('../../src/constant/constant');
module.exports.canUserCreateExam = async (req, res, next) => {
    try {
      const user_id = req.headers.loggedUser;
    
      const userSubscription = await UserSubscriptionDal.getUserSubscription(user_id.id); 
  
      if (!userSubscription || !userSubscription.subscription_id) {
        return res.status(400).json({ message: "User does not have a valid subscription." });
      }
  
      const subscriptionId = userSubscription.subscription_id;
      let questionLimit = 0;
  
      if (subscriptionId === 2) { // Yearly subscription
        questionLimit = CONSTANTS.YEARLY_USER_QUESTIONS_LIMIT;
      } else if (subscriptionId === 3) { // Monthly subscription
        questionLimit = CONSTANTS.MONTHLY_USER_QUESTIONS_LIMIT;
      }
      else {
        // For free users 
        return res.status(400).json({
          message: "You must have a paid subscription (Yearly or Monthly) to create exams."
        });
      }

      const requestedQuestionCount = req.body.question_count;
      if (requestedQuestionCount > questionLimit) {
        return res.status(400).json({
          message: `You can only create up to ${questionLimit} questions for your subscription type.`
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({ message: "Internal server error." });
    }
  };