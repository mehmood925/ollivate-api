require('../src/utils/logger');
async function insertQuestionOption(params) {
  const {
    client,
    question_id,
    question_type,
    correct_answers,
    wrong_answers,
    createdAt,
  } = params;


  const queryText = () => {
    return `INSERT INTO question_option (question_id, question_type, option, created_at, option_selected_count, option_status)
    VALUES ($1, $2, $3, $4, 0, $5)
    RETURNING id, option`
  }

  const optionsData = await Promise.all(
    correct_answers.map(async (option) => {
      const queryOption = {
        text: queryText(),
        values: [question_id, question_type, option, createdAt, 'correct'],
      };
      await client.query(queryOption);
    }),

    wrong_answers.map(async (option) => {
      const queryOption = {
        text: queryText(),
        values: [question_id, question_type, option, createdAt, 'incorrect'],
      };
      await client.query(queryOption);
    }))
    
  return optionsData;
}

async function insertQuestionAnswer(params) {
  const { client, id, format, correct_answers, options, createdAt } = params;
  const correctOptionIds = correct_answers
    .map((answer) => {
      const option = options.find((opt) => opt.option === answer);
      return option ? option.id : null;
    })
    .filter((id) => id !== null);

  await Promise.all(
    correctOptionIds.map(async (optionId) => {
      const queryAnswer = {
        text: `INSERT INTO question_answer (question_id, question_type, option_id, created_at)
               VALUES ($1, $2, $3, $4)
               RETURNING id`,
        values: [id, format, optionId, createdAt],
      };

      const resultAnswer = await client.query(queryAnswer);
      return resultAnswer.rows[0].id;
    }),
  );
}

async function insertDataInOptionResponseSummary(params) {
  const { client, option, createdAt } = params;
  const insertQuery = `
      INSERT INTO option_response_summary (question_id, question_type, option_id, option_selected_count, created_at)
      VALUES ($1, $2, $3, 0, $4)
    `;
  await client.query(insertQuery, [
    option.question_id,
    option.question_type,
    option.option_id,
    createdAt,
  ]);
}

async function insertDataInQuestionResponseSummary(params) {
  const { client, createdAt, question } = params;
  const insertQuery = `
        INSERT INTO question_response_summary (question_id, question_type, total_attempts, correct_attempts, incorrect_attempts, created_at, hint_count, time_spent, report_count)
        VALUES ($1, $2, 0, 0, 0, $3, 0, 0, 0)
      `;
  await client.query(insertQuery, [
    question.question_id,
    question.question_type,
    createdAt,
  ]);
}

const seedQuestionData = async (params) => {
  const { client, createdAt, question } = params;
  try {
    // dont need this metadata any more
    // const questionMetadata = {
    //   question_id: question.id,
    //   question_type: question.format,
    //   statement: question.question,
    //   xp_linked: 20,
    //   image_url: null,
    //   status: 'active',
    //   hint: question.correct_answer_explanation,
    //   rational: question.correct_answer_explanation,
    //   question_code: question.question_id,
    // };
    // update this as well as options will have  additional fields
    const options = await insertQuestionOption({
      client,
      question_id: question.id,
      question_type: question.format,
      correct_answers: question.correct_answers,
      wrong_answers: question.wrong_answers,
      createdAt,

    });
    
    // no need for question answer
    // await insertQuestionAnswer({
    //   client,
    //   id: question.id,
    //   format: question.format,
    //   correct_answers: question.correct_answers,
    //   options,
    //   createdAt,
    // });

    // const queryMetadata = {
    //   text: `INSERT INTO question_metadata (question_id, question_type, statement, xp_linked, image_url, status, hint, rational, question_version, created_at, question_code)
    //              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    //              RETURNING id`,
    //   values: [
    //     questionMetadata.question_id,
    //     questionMetadata.question_type,
    //     questionMetadata.statement,
    //     questionMetadata.xp_linked,
    //     questionMetadata.image_url,
    //     questionMetadata.status,
    //     questionMetadata.hint,
    //     questionMetadata.rational,
    //     'new',
    //     createdAt,
    //     questionMetadata.question_code,
    //   ],
    // };
    // await client.query(queryMetadata);
    // we dont need question response summary 
    // await insertDataInQuestionResponseSummary({
    //   client,
    //   createdAt,
    //   question: {
    //     question_id: questionMetadata.question_id,
    //     question_type: questionMetadata.question_type,
    //   },
    // });
  } catch (err) {
    console.log('Error inserting data:', err);
  }
};

module.exports = { seedQuestionData };
