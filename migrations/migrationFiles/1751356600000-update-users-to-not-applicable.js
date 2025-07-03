module.exports = {
  up: `
    UPDATE "user" SET free_trial_status = 'not_applicable' WHERE free_trial_status = 'pending';
  `,
  down: `
   
  `,
}; 