async function fetchQuestionOptions(client) {
  const query = `
      SELECT question_id, question_type, id
      FROM question_option
    `;
  const result = await client.query(query);
  return result.rows;
}

async function fetchQuestions(client) {
  const query = `
      SELECT question_id, question_type
      FROM question_metadata
    `;
  const result = await client.query(query);
  return result.rows;
}

async function insertDataInOptionResponseSummary(client, options) {
  const insertQuery = `
      INSERT INTO option_response_summary (question_id, question_type, option_id, option_selected_count)
      VALUES ($1, $2, $3, 0)
    `;
  const insertPromises = options.map((option) =>
    client.query(insertQuery, [
      option.question_id,
      option.question_type,
      option.id,
    ]),
  );
  await Promise.all(insertPromises);
}

async function insertDataInQuestionResponseSummary(client, questions) {
  const insertQuery = `
        INSERT INTO question_response_summary (question_id, question_type, total_attempts, correct_attempts, incorrect_attempts)
        VALUES ($1, $2, 0, 0, 0)
      `;
  const insertPromises = questions.map((question) =>
    client.query(insertQuery, [question.question_id, question.question_type]),
  );
  await Promise.all(insertPromises);
}

const seedOptionAndQuestionResponseSummary = async (client) => {
  const options = await fetchQuestionOptions(client);
  await insertDataInOptionResponseSummary(client, options);
  const questions = await fetchQuestions(client);
  await insertDataInQuestionResponseSummary(client, questions);
};

module.exports = { seedOptionAndQuestionResponseSummary };
