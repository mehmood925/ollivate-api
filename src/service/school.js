const errorMessages = require("../constant/error-messages");
const { SchoolDal } = require("../dal/school");
const CustomError = require("../utils/error");


class SchoolService {

  static async saveSchool(params) {
    const { name } = params;
    if(!await SchoolDal.isSchoolNameUnique(name)) throw new CustomError(errorMessages.SCHOOL_NAME_ALREADY_EXISTS)
    return SchoolDal.create(params);
  }


  static listSchools(params){
    const { filter = {}, pagination } = params;
    return SchoolDal.getAllByFilter(filter, pagination);
  }

}

module.exports = { SchoolService };
