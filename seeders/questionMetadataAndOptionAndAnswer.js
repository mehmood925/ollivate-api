async function insertQuestionOption(params) {
  const {
    client,
    question_id,
    question_type,
    correct_answers,
    wrong_answers,
    createdAt,
  } = params;
  const options = [...correct_answers, ...wrong_answers];

  const optionInsertPromises = options.map(async (option) => {
    const queryOption = {
      text: `INSERT INTO question_option (question_id, question_type, option, created_at, option_selected_count)
               VALUES ($1, $2, $3, $4, 0)
               RETURNING id, option`,
      values: [question_id, question_type, option, createdAt],
    };

    const resultOption = await client.query(queryOption);
    return {
      id: resultOption.rows[0].id,
      option: resultOption.rows[0].option,
    };
  });
  const optionsData = await Promise.all(optionInsertPromises);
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

  const answerInsertPromises = correctOptionIds.map(async (optionId) => {
    const queryAnswer = {
      text: `INSERT INTO question_answer (question_id, question_type, option_id, created_at)
               VALUES ($1, $2, $3, $4)
               RETURNING id`,
      values: [id, format, optionId, createdAt],
    };

    const resultAnswer = await client.query(queryAnswer);
    return resultAnswer.rows[0].id;
  });

  await Promise.all(answerInsertPromises);
}

const seedQuestionsMetaDataAndAnswerAndOption = async (params) => {
  const { client, createdAt, question } = params;
  try {
    const questionMetadata = {
      question_id: question.id,
      question_type: question.format,
      statement: question.question,
      xp_linked: 20,
      image_url: null,
      status: 'active',
      hint: question.correct_answer_explanation,
      rational: question.correct_answer_explanation,
      question_code: question.question_id,
    };

    const options = await insertQuestionOption({
      client,
      question_id: question.id,
      question_type: question.format,
      correct_answers: question.correct_answers,
      wrong_answers: question.wrong_answers,
      createdAt,
    });

    await insertQuestionAnswer({
      client,
      id: question.id,
      format: question.format,
      correct_answers: question.correct_answers,
      options,
      createdAt,
    });

    const queryMetadata = {
      text: `INSERT INTO question_metadata (question_id, question_type, statement, xp_linked, image_url, status, hint, rational, question_version, created_at, question_code)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                 RETURNING id`,
      values: [
        questionMetadata.question_id,
        questionMetadata.question_type,
        questionMetadata.statement,
        questionMetadata.xp_linked,
        questionMetadata.image_url,
        questionMetadata.status,
        questionMetadata.hint,
        questionMetadata.rational,
        'new',
        createdAt,
        questionMetadata.question_code,
      ],
    };
    await client.query(queryMetadata);
  } catch (err) {
    console.error('Error inserting data:', err);
  }
};

module.exports = { seedQuestionsMetaDataAndAnswerAndOption };
