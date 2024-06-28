const fs = require('fs');
const path = require('path');

const readJSONFile = (filePath) => {
  try {
    const jsonString = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(jsonString);
  } catch (err) {
    // console.error(`Error reading JSON file '${filePath}':`, err);
    return null;
  }
};

async function fetchQuestionsFromTagTable(client) {
  const query = {
    text: 'SELECT id, title, format FROM tag WHERE type = $1',
    values: ['question'],
  };

  const result = await client.query(query);
  return result.rows;
}

async function insertQuestionOption(client, metadata) {
  const options = [...metadata.correct_answers, ...metadata.wrong_answers];

  const optionInsertPromises = options.map(async (option) => {
    const queryOption = {
      text: `INSERT INTO question_option (question_id, question_type, option)
               VALUES ($1, $2, $3)
               RETURNING id, option`,
      values: [metadata.question_id, metadata.question_type, option],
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

async function insertQuestionAnswer(
  client,
  questionId,
  questionType,
  correctAnswers,
  options,
) {
  const correctOptionIds = correctAnswers
    .map((answer) => {
      const option = options.find((opt) => opt.option === answer);
      return option ? option.id : null;
    })
    .filter((id) => id !== null);

  const answerInsertPromises = correctOptionIds.map(async (optionId) => {
    const queryAnswer = {
      text: `INSERT INTO question_answer (question_id, question_type, option_id)
               VALUES ($1, $2, $3)
               RETURNING id`,
      values: [questionId, questionType, optionId],
    };

    const resultAnswer = await client.query(queryAnswer);
    return resultAnswer.rows[0].id;
  });

  await Promise.all(answerInsertPromises);
}

// Insertion function
const seedQuestionsMetaDataAndAnswerAndOption = async (client) => {
  try {
    const questionsFilePath = path.join(
      __dirname,
      '../',
      'src/data/text/local_Anesthetics_slim.json',
    );

    const questions = readJSONFile(questionsFilePath);
    if (!questions) {
      throw new Error(
        `Unable to read questions JSON file at '${questionsFilePath}'`,
      );
    }

    const tagQuestions = await fetchQuestionsFromTagTable(client);

    questions.forEach(async (jsonQuestion) => {
      const matchedQuestion = tagQuestions.find(
        (q) => q.title === jsonQuestion.question,
      );

      if (matchedQuestion) {
        const questionMetadata = {
          question_id: matchedQuestion.id,
          question_type: matchedQuestion.format,
          statement: jsonQuestion.question,
          xp_linked: 20,
          image_url: null,
          status: 'active',
          hint: jsonQuestion.correct_answer_explanation,
          rational: jsonQuestion.correct_answer_explanation,
        };

        const options = await insertQuestionOption(client, {
          question_id: matchedQuestion.id,
          question_type: matchedQuestion.format,
          correct_answers: jsonQuestion.correct_answers,
          wrong_answers: jsonQuestion.wrong_answers,
        });

        await insertQuestionAnswer(
          client,
          matchedQuestion.id,
          matchedQuestion.format,
          jsonQuestion.correct_answers,
          options,
        );

        // Insert metadata into question_metadata table
        const queryMetadata = {
          text: `INSERT INTO question_metadata (question_id, question_type, statement, xp_linked, image_url, status, hint, rational, question_version)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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
          ],
        };
        await client.query(queryMetadata);
      }
    });
  } catch (err) {
    // console.error('Error inserting data:', err);
  }
};

module.exports = { seedQuestionsMetaDataAndAnswerAndOption };
