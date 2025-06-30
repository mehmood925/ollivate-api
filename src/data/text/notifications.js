require('dotenv').config();

const notifications = [
  {
    title: 'Push Notifications',
  },
  {
    title: 'Email Notifications',
  },
  {
    title: 'SMS Notifications',
  }
];

const notifications_data = [
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'email',
    title: '24 Hours Inactivity',
    subject: 'We Missed You! Time to Continue Your Progress',
    template: `Hi studentName,
      \nWe’ve missed you! It’s been 24 hours since your last visit. Come back and continue your progress with the Ollivate app. 💪📚
      \nWe’re here to support you if you need any assistance. Looking forward to seeing you back soon!
      \nHave a good day 🙂!
      \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'email',
    title: '48 Hours Inactivity',
    subject: 'We Missed You! Let’s Get Back on Track',
    template: `Hi studentName,
      \nWe noticed that you haven’t been active in the learning app recently. 😔 We don’t want you to miss out on valuable XP and the chance to maintain your streak.
      \nTake a moment to check out the app and catch up on what’s new. If you need any assistance or have any questions, please don’t hesitate to reach out.
      \nWe’re here to support you!
      \nHave a good day 🙂!
      \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'email',
    title: '72 Hours Inactivity',
    subject: 'We’ve Missed You – Explore What’s New!',
    template: `Hi studentName,
      \nIt’s been a while since you last used the app, and we’ve missed you! 🌟 There are new lessons and exciting updates waiting for you. Your progress and achievements are just a click away.
      \nCome back and explore what’s new. If you need any help or have questions, feel free to contact us.
      \nLooking forward to seeing you back!
      \nHave a good day 🙂!
      \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'email',
    title: '96 Hours Inactivity',
    subject: 'We Miss Your Presence – Let’s Catch Up!',
    template: `Hi studentName,
      \nWe really miss having you around! 🌟 It’s been quite some time since you last engaged with the app. We have new content and updates ready for you.
      \nIf there’s anything we can do to help you get back on track, please let us know. We’re eager to support you in your learning journey!
      \nHave a good day 🙂!
      \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'email',
    title: '120 Hours Inactivity',
    subject: 'We Miss You! Let’s Get Back on Track',
    template: `Hi studentName,
      \nIt’s been quite some time since we last saw you, and we wanted to check in. 🌟 We’re here to support you and help you get the most out of your learning journey.
      \nIf there’s anything we can do to assist you in getting back on track, please don’t hesitate to let us know. We genuinely miss your participation and would love to see you back!
      \nLooking forward to having you with us again. 📚
      \nHave a good day 🙂!
      \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'sms',
    title: '24 Hours Inactivity',
    subject: null,
    template: `"Hey studentName, 
    \nwe’ve missed you! It’s been 24 hours since your last visit. Come back and continue your progress!" 💪📚
    \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'sms',
    title: '48 Hours Inactivity',
    subject: null,
    template: `Hi studentName,
    \nwe noticed you haven’t been on the app for a while. 😔 Use the Ollivate app and catch up. We’re here to help if you need any assistance. 📚💡
    \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'sms',
    title: '72 Hours Inactivity',
    subject: null,
    template: `Hi studentName,
    \nwe’ve missed you! 🌟 It’s been a while since you last used the app. We’ve got exciting updates waiting for you. Come back and see what’s new, your progress and achievements are just a login away! 🚀📚
    \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'sms',
    title: '96 Hours Inactivity',
    subject: null,
    template: `Hi studentName,
    \nwe really miss having you around! 🌟 It’s been a while since you last used the app, and we wanted to check in. There are exciting updates waiting for you. We’re here to help if you need anything. Come back and get back on track! 🚀📚
    \nThe Ollivate Team`,
  },
  {
    notification_id: 'Inactivity Notifications',
    // notification_type: 'sms',
    title: '120 Hours Inactivity',
    subject: null,
    template: `Hi studentName,
    \nit’s been quite some time since we last saw you! We’re here to support you and make sure you get the most out of your learning journey. If there’s anything we can do to help you get back on track, just let us know. We miss your participation and would love to see you back! 🌟📚
    \nThe Ollivate Team`,
  },
  {
    notification_id: 'Push Notifications',
    // notification_type: 'Push',
    title: 'Daily Question',
    subject: "Hey there! I promise completing one question will only take a minute of your day, and you'll earn some awesome XP while you're at it. Let's do this together!",
    template: "user_notification",
  }
];

module.exports = { notifications, notifications_data };
