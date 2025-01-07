const fs = require('fs')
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

module.exports = {
  readJSONFile,
  createPagination
}