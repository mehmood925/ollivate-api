const path = require('path');
const { uploadJpgToS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');

const seedTutorialImages = async (params) => {
  try {
    const { client } = params;
    const mFolderPath = path.join(
      __dirname,
      '../src/data/mobileTutorialImages',
    );
    const mFileNames = fs.readdirSync(mFolderPath);
    let mFiles = mFileNames.filter((file) => path.extname(file) === '.jpg');
    const wFolderPath = path.join(__dirname, '../src/data/webTutorialImages');
    const wFileNames = fs.readdirSync(wFolderPath);
    let wFiles = wFileNames.filter((file) => path.extname(file) === '.jpg');
    console.log(mFolderPath);
    console.log(wFolderPath);
    mFiles.sort((a, b) => {
      const numA = parseInt(a.match(/\d+/)[0], 10);
      const numB = parseInt(b.match(/\d+/)[0], 10);
      return numA - numB;
    });
    wFiles.sort((a, b) => {
      const numA = parseInt(a.match(/\d+/)[0], 10);
      const numB = parseInt(b.match(/\d+/)[0], 10);
      return numA - numB;
    });
    for (const file of mFiles) {
      const query = `SELECT * FROM "tutorial_image" WHERE "type" = 'mobile' AND "order" = ${file.split('_')[1]}`;
      const response = await client.query(query);
      if (!response.rows[0]) {
        const filePath = path.join(mFolderPath, file);
        try {
          const url = await uploadJpgToS3(filePath, file);
          const query = `INSERT INTO "tutorial_image" ("type", "order", "url") VALUES ('mobile', ${file.split('_')[1]}, '${url}') RETURNING *;`;
          await client.query(query);
        } catch (error) {
          console.error(`Error uploading ${file}:`, error);
        }
      }
    }
    for (const file of wFiles) {
      const query = `SELECT * FROM "tutorial_image" WHERE "type" = 'web' AND "order" = ${file.split('_')[1]}`;
      const response = await client.query(query);
      if (!response.rows[0]) {
        const filePath = path.join(wFolderPath, file);
        try {
          const url = await uploadJpgToS3(filePath, file);
          const query = `INSERT INTO "tutorial_image" ("type", "order", "url") VALUES ('web', ${file.split('_')[1]}, '${url}') RETURNING *;`;
          await client.query(query);
        } catch (error) {
          console.error(`Error uploading ${file}:`, error);
        }
      }
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { seedTutorialImages };
