const fs = require('fs')
const { DateTime } = require('luxon');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const libre = require('libreoffice-convert');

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

      // Return base64 string (or you can return Buffer directly if needed)
      const base64PDF = pdfBuf.toString('base64');
      resolve(base64PDF);
    });
  });
}

module.exports = {
  readJSONFile,
  createPagination,
  dateFormat,
  dateFormatNow,
  getDaysToExpire,
  jsDateToMillis,
  replaceDocPlaceholders,
  generateDocBufferToPdfBuffer
}