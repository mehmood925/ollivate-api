const fs = require('fs')
const { DateTime } = require('luxon');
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

module.exports = {
  readJSONFile,
  createPagination,
  dateFormat,
  dateFormatNow,
  getDaysToExpire
}