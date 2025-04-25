require('dotenv').config();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { logger } = require('../utils/logger');

const uploads = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|svg/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    if (mimetype && extname) {
      return cb(null, true);
    }
    return cb(new Error('Only .jpeg, .jpg, .png, and .svg files are allowed!'));
  },
});

const validateFile = (buffer) => {
  if (
    buffer.toString('hex', 0, 4) === '89504e47' ||
    buffer.toString('hex', 0, 2) === 'ffd8' ||
    buffer.toString('utf8', 0, 5) === '<?xml' ||
    buffer.toString('utf8', 0, 4) === '<svg'
  )
    return true;
  else return false;
};

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const uploadFileToS3 = async (file) => {
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `${Date.now()}_9e550abf5adb_${file.originalname}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };
  try {
    const command = new PutObjectCommand(params);
    await s3Client.send(command);
    const location = `https://${params.Bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${params.Key}`;
    return location;
  } catch (err) {
    throw new Error('File upload failed');
  }
};

const deleteFromS3 = async (url) => {
  // const urlParts = new URL(url);
  // const bucket = urlParts.hostname.split('.')[0];
  // const key = decodeURIComponent(urlParts.pathname.substring(1));

  // const deleteParams = {
  //   Bucket: bucket,
  //   Key: key,
  // };

  try {
//    const command = new DeleteObjectCommand(deleteParams);
  //  await s3Client.send(command);
    return true;
  } catch (err) {
    throw new Error('Failed to delete file from S3');
  }
};

const uploadSvgToS3 = async (params) => {
  const { title } = params;
  const folderPath = path.join(__dirname, '../data/icons');
  let fileName = `${title.replace(/\s+/g, '').toLowerCase()}.svg`;
  const filePath = path.join(folderPath, fileName);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const fileContent = fs.readFileSync(filePath);

  const s3Params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `icons/${fileName}`,
    Body: fileContent,
    ContentType: 'image/svg+xml',
  };

  try {
    const command = new PutObjectCommand(s3Params);
    await s3Client.send(command);
    const location = `https://${s3Params.Bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Params.Key}`;
    return location;
  } catch (error) {
    logger.info(error.message);
    throw err;
  }
};

const uploadToS3 = async (filePath, fileName) => {
  const fileContent = fs.readFileSync(filePath);

  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `icons/${fileName}`,
    Body: fileContent,
    ContentType: 'image/svg+xml',
  };

  try {
    const command = new PutObjectCommand(params);
    await s3Client.send(command);
    const location = `https://${params.Bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${params.Key}`;
    return location;
  } catch (err) {
    throw new Error('File upload failed');
  }
};

const uploadJpgToS3 = async (filePath, fileName) => {
  try {
    const fileContent = fs.readFileSync(filePath);
    const params = {
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: `images/${fileName}`,
      Body: fileContent,
      ContentType: 'image/jpeg',
    };

    const command = new PutObjectCommand(params);
    await s3Client.send(command);
    const location = `https://${params.Bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${params.Key}`;
    return location;
  } catch (err) {
    console.error('Error uploading JPG file:', err);
    throw new Error('JPG file upload failed');
  }
};

module.exports = {
  uploads,
  uploadFileToS3,
  deleteFromS3,
  uploadSvgToS3,
  uploadToS3,
  validateFile,
  uploadJpgToS3,
};
