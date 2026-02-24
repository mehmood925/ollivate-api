const { TempFileDal } = require("../dal/tempFile");

class TempFileService{
    static create(params){
        return TempFileDal.create(params)
    }

    static getFiles(params){
        return TempFileDal.getByFilter(params)
    }

    static deleteFiles(params){
        return TempFileDal.deleteByFilter(params)
    }

    static updateFile(params){
        return TempFileDal.updateByFilter(params);
    }
}

module.exports = { TempFileService }