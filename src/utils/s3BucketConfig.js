require('dotenv').config();
const path = require('path');
const multer = require('multer');
const AWS = require('aws-sdk');

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const uploads = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    if (mimetype && extname) {
      return cb(null, true);
    }
    return cb(new Error('Only .jpeg, .jpg, and .png files are allowed!'));
  },
});

const uploadFileToS3 = (file) => {
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: `${Date.now()}_9e550abf5adb_${file.originalname}`,
    Body: file.buffer,
    ContentType: file.mimetype,
  };

  return new Promise((resolve, reject) => {
    s3.upload(params, (err, data) => {
      if (err) {
        reject(new Error('File upload failed'));
      } else {
        resolve(data.Location);
      }
    });
  });
};

const deleteFromS3 = async (url) => {
  const urlParts = new URL(url);
  const bucket = urlParts.hostname.split('.')[0];
  const key = decodeURIComponent(urlParts.pathname.substring(1));

  const deleteParams = {
    Bucket: bucket,
    Key: key,
  };

  await s3.deleteObject(deleteParams).promise();
  return true;
};

module.exports = {
  uploads,
  uploadFileToS3,
  deleteFromS3,
};
