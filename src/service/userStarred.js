const { CONSTANTS } = require("../constant/constant");
const { TagDal, CrnaTagDal } = require("../dal");

const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async starQuestion(params) {
    return UserStarredDal.create(params);
  }

  static async unStarQuestion(params) {
    return UserStarredDal.deleteByFilter(params);
  }

  static getAllUserStarred(params){
    const { index, value, skip, limit, filter, search, role } = params;
    return UserStarredDal.getAllUserStarred(index, value, { skip, limit }, filter, search, role);
  }

  static getAllUserStarredCount(params){
    const { index, value, filter, search,role } = params;
    return UserStarredDal.getAllUserStarred(index, value, null, filter, search,role, true);
  }

  static deleteUserStarred(params, role){
    return UserStarredDal.deleteById(params.id, role);
  }

  static getAllByFilter(params, role){
    const { filter, pagination } = params;
    return UserStarredDal.getAllByFilter(filter,role, pagination)
  }

 
 static isTagQuestion(params, roleType) {
    return roleType === CONSTANTS.CRNA
      ? CrnaTagDal.isTagOfType(params.tag_id, 'question')
      : TagDal.isTagQuestion(params.tag_id);
  }
  
  

  static alreadyStared(params, role = CONSTANTS.SRNA){
    return UserStarredDal.getByUserIdAndTagId(params, role)
  }
}

module.exports = { UserStarredService };
