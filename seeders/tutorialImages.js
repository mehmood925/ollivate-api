const path = require('path');
const { uploadJpgToS3, deleteFromS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');

const seedTutorialImages = async (params) => {
  try {
    const { client } = params;
    const folderPath = path.join(__dirname, '../src/data/tutorialImages');
    const fileNames = fs.readdirSync(folderPath);
    let files = fileNames.filter((file) => path.extname(file) === '.jpg');
    files.sort((a, b) => {
      const numA = parseInt(a.match(/\d+/)[0], 10);
      const numB = parseInt(b.match(/\d+/)[0], 10);
      return numA - numB;
    });

    if(process.env.ALLOW_SEEDER_TO_REWRITE && process.env.ALLOW_SEEDER_TO_REWRITE == "true"){
      const query = `TRUNCATE TABLE "tutorial_image" RESTART IDENTITY`;
      await client.query(query);
    }
 
    for (const file of files) {
      let avoidInsertProcess = false;
      if(!process.env.ALLOW_SEEDER_TO_REWRITE || process.env.ALLOW_SEEDER_TO_REWRITE == "false"){
        const query = `SELECT * FROM "tutorial_image" WHERE "type" = '${file.split('_')[0]}' AND "title" = '${file.split('_')[1]}' AND "order" = ${file.split('_')[2]}`;
        const response = await client.query(query);
        avoidInsertProcess = response.rows[0];
      }

      if (!avoidInsertProcess) {
        const filePath = path.join(folderPath, file);
        try {
          const url = await uploadJpgToS3(filePath, file);
          const query = `INSERT INTO "tutorial_image" ("type", "title", "order", "url") VALUES ('${file.split('_')[0]}', '${file.split('_')[1]}', ${file.split('_')[2]}, '${url}') RETURNING *;`;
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
