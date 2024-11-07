const bcrypt = require('bcrypt');
const { getAdminUsers } = require('../src/data/text/adminUser');
const path = require('path');
const { uploadToS3 } = require('../src/utils/s3BucketConfig');
const fs = require('fs');
require('../src/utils/logger');

const seedIcons = async (params) => {
  try {
    const { client } = params;
    const folderPath = path.join(__dirname, '../src/data/icons');
    const fileNames = fs.readdirSync(folderPath); // Read all files in the folder
    const svgFiles = fileNames.filter((file) => path.extname(file) === '.svg'); // Filter SVG files

    for (const file of svgFiles) {
      const query = `SELECT * FROM "icons" WHERE tag_search_index = '${file}'`;
      const response = await client.query(query);
      if (!response.rows[0]) {
        const filePath = path.join(folderPath, file);
        try {
          const url = await uploadToS3(filePath, file);
          const query = `INSERT INTO "icons" ("tag_search_index", "url") VALUES ('${file}', '${url}') RETURNING *;`;
          await client.query(query);
        } catch (error) {
          console.log(`Error uploading ${file}:`, error);
        }
      }
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = { seedIcons };
