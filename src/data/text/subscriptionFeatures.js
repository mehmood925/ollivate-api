const subscriptionFeatures = {
  "free":  {
    plan: "Free Plan",
    features: [
      "Spaced Repetition of Questions",
      "Responsive Question Design",
      "Personalized Progress Tracking",
      "Access to >6000 questions",
      "5 Hearts a day",
      "10 notes",
      "25 starred questions",
      "Practice Quizzes/Exams capped at 10 questions",
    ],
    recurring: null,
  },
  "monthly": {
    
    plan: "Monthly Base Plan",
    features: [
      "Spaced Repetition of Questions",
      "Responsive Question Design",
      "Personalized Progress Tracking",
      "Access to >6000 questions",
      "Unlimited Hearts",
      "Olli Super",
      "Unlimited note taking",
      "Unlimited starring of questions",
      "Review previous lessons at any time",
      "Unlimited quizzes and tests",
      "Best chance for success!",
    ],
    recurring: 'monthly',
  },
  "yearly": {
    plan: "Yearly Base Plan",
    features: [
      "Spaced Repetition of Questions",
      "Responsive Question Design",
      "Personalized Progress Tracking",
      "Access to >6000 questions",
      "Unlimited Hearts",
      "Olli Super",
      "Unlimited note taking",
      "Unlimited starring of questions",
      "Review previous lessons at any time",
      "Unlimited quizzes and tests",
      "Best chance for success!",
    ],
    recurring: 'yearly',
  }
};
  
  module.exports = { subscriptionFeatures };
  