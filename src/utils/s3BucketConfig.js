require('dotenv').config();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { logger } = require('../utils/logger');
const FileType = require('file-type');

const uploads = multer({
  storage: multer.memoryStorage(),
  // Default 1MB limit is too small for PDF files which often contain images, 
  // multiple pages, or high-quality content. 25MB allows for more complex documents
  // while still maintaining reasonable server load and upload times.
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|svg|pdf/;
    const extname = filetypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true); // defer deep check to validateFile
    }
    return cb(new Error('Only .jpeg, .jpg, .png, and .svg files are allowed!'));
  },
});

const validateFile = async (buffer, originalname) => {
  const extFromName = path.extname(originalname).toLowerCase();
  const fileType = await FileType.fromBuffer(buffer);
  
  if (!fileType) {
    return false;
  }

  const { mime, ext: actualExt } = fileType;
  
  // Map actual MIME to expected extension
  const expectedMimeExtPairs = {
    'image/jpeg': ['.jpeg', '.jpg'],
    'image/png': ['.png'],
    'image/svg+xml': ['.svg'],
    'application/pdf': ['.pdf'],
  };

  const validExts = expectedMimeExtPairs[mime];
  
  // Strict match: extension must exactly match detected type
  const isExtensionMatch = validExts?.includes(extFromName);
  
  if (!isExtensionMatch) {
    return false;
  }

  return true;
};

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const uploadFileToS3 = async (file, fileName=null) => {
  if (!fileName) {
    file.originalname = `9e550abf5adb_${file.originalname}`;
  }
  const _fileName = fileName ?? file.originalname;
  const _filteredFileName = `${Date.now()}_${_fileName.replace(/[^a-zA-Z0-9_.]/g, '')}`;
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: _filteredFileName,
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
  const urlParts = new URL(url);
  const bucket = urlParts.hostname.split('.')[0];
  const key = decodeURIComponent(urlParts.pathname.substring(1));

  const deleteParams = {
    Bucket: bucket,
    Key: key,
  };

  try {
    const command = new DeleteObjectCommand(deleteParams);
    await s3Client.send(command);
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


const uploadPdfToS3FromBuffer = async (fileBuffer, s3Key, contentType = 'application/pdf') => {
  try {
    // Check if file already exists
    await s3Client.send(
      new HeadObjectCommand({ Bucket: process.env.AWS_S3_BUCKET_NAME, Key: s3Key })
    );
    logger.info(`🟡 File already exists in S3: ${s3Key}`);
    return `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      // Upload file
      const command = new PutObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET_NAME,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: contentType,
      });

      await s3Client.send(command);
      const location = `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
      logger.info(`🟢 Uploaded to S3: ${location}`);
      return location;
    } else {
      throw err;
    }
  }
};

module.exports = { uploadPdfToS3FromBuffer };

const getCleanFileName = ({ file, name, type }) => {
  // Default to pdf if no file is provided or extension can't be determined
  const extension = file?.originalname?.split('.')?.pop()?.toLowerCase() || type?.toLowerCase() || 'pdf';
  // Ensure we have a valid name, defaulting to type-timestamp if not provided
  const safeName = name ? name.toString().trim().replace(/[^\w\-]+/g, '-').toLowerCase() : (type?.toLowerCase() || 'file');
  const timestamp = Date.now();
  return `${safeName}-${type}-${timestamp}.${extension}`;
};

const uploadFileToS3Folder = async (file, fileName=null, folder='') => {
  const _fileName = fileName ?? file.originalname;
  const _filteredFileName = _fileName.replace(/[^a-zA-Z0-9_.]/g, '');
  const key = folder ? `${folder}/${_filteredFileName}` : _filteredFileName
  const params = {
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: key,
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


module.exports = {
  uploads,
  uploadFileToS3,
  deleteFromS3,
  uploadSvgToS3,
  uploadToS3,
  validateFile,
  uploadJpgToS3,
  uploadPdfToS3FromBuffer,
  getCleanFileName,
  uploadFileToS3Folder
};
