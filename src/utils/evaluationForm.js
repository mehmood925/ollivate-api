const submissions = [
  {
    aanaCourseID: 1045475,
    aanaClassID: 179114,
    beginDate: '2025-04-14',
    maxCeCredit: 12,
    apRecordID: 33455,
  },
  {
    aanaCourseID: 1045476,
    aanaClassID: 179115,
    beginDate: '2025-04-14',
    maxCeCredit: 10,
    apRecordID: 33455,
  },
];

const aanaMemberIDs = [71903, 149842, 149015];

const getAanaSamplePayload = () => {
  const randomMemberID =
    aanaMemberIDs[Math.floor(Math.random() * aanaMemberIDs.length)];
  const randomSubmission =
    submissions[Math.floor(Math.random() * submissions.length)];

  const ceCreditsEarned =
    Math.floor(Math.random() * randomSubmission.maxCeCredit) + 0;

  return {
    aanaMemberID: randomMemberID,
    aanaCourseID: randomSubmission.aanaCourseID,
    aanaClassID: randomSubmission.aanaClassID,
    beginDate: randomSubmission.beginDate,
    dateEarned: randomSubmission.beginDate,
    ceCreditsEarned: ceCreditsEarned,
    apRecordID: randomSubmission.apRecordID,
  };
};

const getFormOptions = () => {
  return ['Excellent - 1', 'Good - 2', 'Adequate - 3', 'Fair - 4', 'Poor - 5'];
};

module.exports = { getAanaSamplePayload, getFormOptions };
