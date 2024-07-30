async function fetchQuestionOptions(client, createdAt) {
  const query = `
      SELECT question_id, question_type, id
      FROM question_option
      Where created_at = $1;
    `;
  const result = await client.query(query, [createdAt]);
  return result.rows;
}

async function fetchQuestions(client, createdAt) {
  const query = `
      SELECT question_id, question_type
      FROM question_metadata
      Where created_at = $1;
    `;
  const result = await client.query(query, [createdAt]);
  return result.rows;
}

async function insertDataInOptionResponseSummary(client, options, createdAt) {
  const insertQuery = `
      INSERT INTO option_response_summary (question_id, question_type, option_id, option_selected_count, created_at)
      VALUES ($1, $2, $3, 0, $4)
    `;
  const insertPromises = options.map((option) =>
    client.query(insertQuery, [
      option.question_id,
      option.question_type,
      option.id,
      createdAt,
    ]),
  );
  await Promise.all(insertPromises);
}

async function insertDataInQuestionResponseSummary(
  client,
  questions,
  createdAt,
) {
  const insertQuery = `
        INSERT INTO question_response_summary (question_id, question_type, total_attempts, correct_attempts, incorrect_attempts, created_at, hint_count, time_spent, report_count)
        VALUES ($1, $2, 0, 0, 0, $3, 0, 0, 0)
      `;
  const insertPromises = questions.map((question) =>
    client.query(insertQuery, [
      question.question_id,
      question.question_type,
      createdAt,
    ]),
  );
  await Promise.all(insertPromises);
}

async function updateFileProgress(client, createdAt, status) {
  const query =
    'UPDATE upload_history SET status = $1 WHERE creation_time = $2';
  const values = [status, createdAt];
  await client.query(query, values);
}

const seedOptionAndQuestionResponseSummary = async (client, createdAt) => {
  const options = await fetchQuestionOptions(client, createdAt);
  await insertDataInOptionResponseSummary(client, options, createdAt);
  const questions = await fetchQuestions(client, createdAt);
  await insertDataInQuestionResponseSummary(client, questions, createdAt);
  const creationTime = Math.floor(createdAt.getTime() / 1000);
  await updateFileProgress(client, creationTime, 'completed');
};

module.exports = { seedOptionAndQuestionResponseSummary };
