const fs = require('fs-extra');
const path = require('path');
const AWS = require('aws-sdk');
const { logger } = require('../src/utils/logger');

const s3 = new AWS.S3({
    region: process.env.AWS_REGION,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

const bucketName = process.env.AWS_S3_BUCKET_NAME;
  
const rootFolder = path.join(__dirname, "../src/data/crna");
const jsonFolder = path.join(rootFolder, 'topic', 'jsonv2');

console.log(rootFolder)
console.log(jsonFolder)

async function uploadToS3(filePath, s3Key) {
  try {
      await s3.headObject({ Bucket: bucketName, Key: s3Key }).promise();
      logger.info(`🟡 File already exists in S3: ${s3Key}`);
      return `https://${bucketName}.s3.amazonaws.com/${s3Key}`;
  } catch (err) {
      if (err.code === 'NotFound') {
          const fileContent = await fs.readFile(filePath);
          const params = {
              Bucket: bucketName,
              Key: s3Key,
              Body: fileContent,
              ContentType: 'application/pdf'
          };
          const { Location } = await s3.upload(params).promise();
          logger.info(`🟢 Uploaded to S3: ${Location}`);
          return Location;
      } else {
          throw err;
      }
  }
}

function findJsonFile(folderName, jsonFiles) {
    return jsonFiles.find(f => f.includes(folderName));
}

async function updateDatabase(client, topicTitle, url, isHorizontal) {
  const column = isHorizontal ? 'horizontal_url' : 'vertical_url';

  // Check if URL is already set in DB
  const checkQuery = `SELECT content->>'${column}' AS existing FROM crna_tag WHERE title = $1`;
  const { rows } = await client.query(checkQuery, [topicTitle]);
  const existing = rows[0]?.existing;

  if (existing === url) {
      logger.info(`🟡 URL already exists in DB for ${topicTitle} → ${column}`);
      return;
  }

  const updateQuery = `
      UPDATE crna_tag
      SET content = jsonb_set(coalesce(content, '{}'), '{${column}}', to_jsonb($1::text))
      WHERE title = $2;
  `;
  await client.query(updateQuery, [url, topicTitle]);
  logger.info(`🟢 Updated DB for ${topicTitle} → ${column}`);
}

const addCRNATopicContent = async (params) => {
  try {
    const { client } = params;

    const folders = await fs.readdir(rootFolder);
    const jsonFiles = await fs.readdir(jsonFolder);
  
    for (const folder of folders) {
      const subDir = path.join(rootFolder, folder);
      if (!(await fs.stat(subDir)).isDirectory() || folder === 'topic') continue;
    
      const files = await fs.readdir(subDir);
      const pdfFiles = files.filter(f => f.endsWith('.pdf'));
      if (pdfFiles.length === 0) continue;
    
      const matchedJson = findJsonFile(folder, jsonFiles);
      if (!matchedJson) continue;
    
      const jsonData = await fs.readJSON(path.join(jsonFolder, matchedJson));
      const firstTopic = jsonData.questions?.[0]?.assigned_topics?.[0];
      if (!firstTopic) continue;
    
      for (const pdfName of pdfFiles) {
        const pdfPath = path.join(subDir, pdfName);
        const s3Key = `crna/${folder}/${pdfName}`;
        const url = await uploadToS3(pdfPath, s3Key);
        logger.info(url)
        const isHorizontal = pdfName.toLowerCase().includes('horizontal');
        const isVertical = pdfName.toLowerCase().includes('vertical');
    
        if (!isHorizontal && !isVertical) {
          logger.info(`Skipping ${pdfName} — not identified as horizontal or vertical`);
          continue;
        }
    
        logger.info(`Updating topic "${firstTopic}" with ${isHorizontal ? 'horizontal' : 'vertical'} URL`);
        await updateDatabase(client, firstTopic, url, isHorizontal);
      }
    }
    logger.info('All files processed');

  } catch (error) {
    logger.info('====> ERROR CRNA TOPIC CONTENT SEEDER');
    logger.error(error.message);
  }
}

  
module.exports = {addCRNATopicContent}