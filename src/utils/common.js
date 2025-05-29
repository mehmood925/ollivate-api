const fs = require('fs')
const { DateTime } = require('luxon');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const libre = require('libreoffice-convert');
<<<<<<< Updated upstream
const { CONSTANTS } = require('../constant/constant');
=======
const path = require('path');
const { logger } = require('./logger');
>>>>>>> Stashed changes

const readJSONFile = (filePath) => {
    try {
      const jsonString = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(jsonString);
    } catch (err) {
      return null;
    }
};

const createPagination = (currentPage, totalRecords, recordsPerPage) => {
  return {
    currentPage: Number(currentPage),
    totalRecords: Number(totalRecords),
    totalPages: Math.ceil(totalRecords/recordsPerPage),
    recordsPerPage: Number(recordsPerPage)
  }
}

const dateFormat = (epoch) => {
  return DateTime.fromMillis(epoch).toFormat('yyyy-MM-dd HH:mm:ss.SSS');
};

const dateFormatNow = () => {
  return DateTime.fromMillis(Date.now()).toFormat('yyyy-MM-dd HH:mm:ss.SSS');
};

const getDaysToExpire = (expired_date) => {
  if (!expired_date) return null;
  return Math.ceil((expired_date * 1000 - Date.now()) / (1000 * 60 * 60 * 24));
}

const jsDateToMillis = (date) => {
  return DateTime.fromJSDate(date).toMillis();
};

const replaceDocPlaceholders = (data, absolutePath) => {
  const content = fs.readFileSync(absolutePath, 'binary');

  const zip = new PizZip(content);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
  });
  doc.render(data);
  
  return doc;
};

const generateDocBufferToPdfBuffer = (docxBuf) => {
  // Convert docx buffer to pdf (also in-memory)
  return new Promise((resolve, reject) => {
    libre.convert(docxBuf, '.pdf', undefined, (err, pdfBuf) => {
      if (err) {
        console.error('❌ Error converting to PDF:', err);
        return reject(err);
      }
      resolve(pdfBuf);
    });
  });
}
const getTableName = (base, role) => role === CONSTANTS.CRNA ? `crna_${base}` : base;


const cleanString = (str) => {
  return str.replace(/[^a-zA-Z0-9\-_ ]/g, '').trim();
}

const getFileExtension = (file) => {
  if (file?.originalname) {
    return path.extname(file.originalname).slice(1).toLowerCase();
  }
  if (file?.mimetype) {
    return file.mimetype.split('/')[1]?.toLowerCase() || '';
  }
  return '';
}

const getCleanFileName = (params) => {
  let fileName = null;
  try{
    const { name, type, file } = params;
    fileName = `${type}_${cleanString(name)}_.${getFileExtension(file)}`
  }catch(err){
    logger.info(`Error while generating clean file name: ${err.message}`)
  }
  logger.info(`file name is: ${fileName}`)
  return fileName;
}

module.exports = {
  readJSONFile,
  createPagination,
  dateFormat,
  dateFormatNow,
  getDaysToExpire,
  jsDateToMillis,
  replaceDocPlaceholders,
  generateDocBufferToPdfBuffer,
  getTableName,
  getCleanFileName
}