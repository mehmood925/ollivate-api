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

const aanaMemberIDs = [47752, 82562];

const getAanaSamplePayload = (credits = 1) => {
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
    ceCreditsEarned: credits,
    apRecordID: randomSubmission.apRecordID,
  };
};

const getFormOptions = () => {
  return ['Excellent', 'Good', 'Adequate', 'Fair', 'Poor'];
};

const getRemainingDays = (submissionDate) => {
  const MS_PER_DAY = 1000 * 60 * 60 * 24;
  const TOTAL_DAYS = 30;
  const currentDate = new Date();
  const submissionDateObj = new Date(submissionDate);

  if (!submissionDate || isNaN(new Date(submissionDate).getTime())) {
    return null;
  }

  const timeDifference = currentDate - submissionDateObj;
  const daysPassed = Math.floor(timeDifference / MS_PER_DAY);
  const daysRemaining = TOTAL_DAYS - daysPassed;
  return Math.max(0, daysRemaining);
};

function mergeWithTimestamp(existing = {}, newData = {}) {
    const now = new Date();
    return {
        ...existing,
        [now.toISOString()]: newData,
    };
}

const getCreditsFromOldestPayload = (submission) => {
    const payloads = submission.evaluation_form_payload || {};
    const timestamps = Object.keys(payloads);
    if (timestamps.length === 0) return 0;

    const oldestTimestamp = timestamps.sort()[0]; // ISO strings sort chronologically
    const oldestPayload = payloads[oldestTimestamp];

    return oldestPayload.ceCreditsEarned ?? 1; // default 1 
};

function getLatestTimestamp(obj) {
    const timestamps = Object.keys(obj);
    if (timestamps.length === 0) return null;
    return timestamps.reduce((latest, current) => {
        const latestDate = new Date(latest);
        const currentDate = new Date(current);
        return currentDate > latestDate ? current : latest;
    }, timestamps[0]);
}

module.exports = { getAanaSamplePayload, getFormOptions, getRemainingDays, mergeWithTimestamp, getCreditsFromOldestPayload, getLatestTimestamp };
