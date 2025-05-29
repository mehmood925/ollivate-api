const path = require('path');
const axios = require('axios');
const fs = require('fs');

async function fetchQuestion(id, client) {
  const query = `SELECT id, title FROM tag WHERE "type" = 'question' and id = ${id}`;
  const response = await client.query(query);
  if (response.rows.length > 0) return response.rows[0];
  else return null;
}

async function updateQuestion(id, inputRationaleUrl, client) {
  // Check if the question exists
  const selectQuery = `SELECT id, images_url FROM tag WHERE type = 'question' AND id = $1`;
  const result = await client.query(selectQuery, [id]);

  if (result.rows.length === 0) return null;
  const _question = result.rows[0];
  const existingImagesUrl = _question.images_url;

  let newImagesUrl;

  if (!existingImagesUrl) {
    // If images_url is null, create a new object
    newImagesUrl = {
      hintUrl: '',
      rationaleUrl: inputRationaleUrl,
    };
  } else {
    // If images_url exists, update only the rationaleUrl
    newImagesUrl = { ...existingImagesUrl, rationaleUrl: inputRationaleUrl };
  }

  const updateQuery = `
      UPDATE tag
      SET images_url = $1
      WHERE id = $2 AND type = 'question'
    `;

  await client.query(updateQuery, [newImagesUrl, id]);

  return {
    id,
    updatedImagesUrl: newImagesUrl,
  };
}

const readJSONFile = (filePath) => {
  try {
    const jsonString = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(jsonString);
  } catch (err) {
    return null;
  }
};

const syncRationaleImages = async (params) => {
  const { client } = params;
  const filePath = path.join(
    __dirname,
    '../',
    'src/data/text/db_all_questions_v1.json',
  );

  const raw = readJSONFile(filePath);
  // const data = JSON.parse(raw);
  const questionsArray = Object.values(raw).flat();

  // Total question count
  const total_question_count = questionsArray.length;
  console.log('Total questions:', total_question_count);

  // Filter questions with rationale_image starting with 'https://ollivate'
  const questions_with_rationale_images = questionsArray.filter((q) =>
    q.rationale_image?.startsWith('https://ollivate'),
  );

  // Count of questions with rationale_image
  const questions_with_rationale_images_count =
    questions_with_rationale_images.length;
  console.log(
    'Questions with rationale images:',
    questions_with_rationale_images_count,
  );

  // Replace 'uat-frontend' with 'prod' in rationale_image
  const prod_url_rationals = questions_with_rationale_images.map((q) => ({
    ...q,
    rationale_image: q.rationale_image.replace('uat-frontend', 'prod'),
  }));

  console.log('prod_url_rationals_count: ', prod_url_rationals.length);
  // Initialize found counter
  console.log('Validating all urls...');
  let found = 0;
  let updated_in_db = 0;
  for (let i = 0; i < prod_url_rationals.length; i++) {
    const question = prod_url_rationals[i];

    const result = await fetchQuestion(question.question_id, client);

    if (result) {
      found += 1;
      const result = await checkImageExists(question.rationale_image);
      if (result) {
        await updateQuestion(
          question.question_id,
          question.rationale_image,
          client,
        );
        updated_in_db += 1;
      }
    }
  }

  console.log('Found in DB:', found);
  console.log('Updated titles in DB:', updated_in_db);
};

async function checkImageExists(url) {
  try {
    const response = await axios.head(url);
    if (response.status === 200) {
      return true;
    }
    return false;
  } catch (error) {
    return false;
  }
}

module.exports = { syncRationaleImages };
