const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async starQuestion(params) {
    return UserStarredDal.create(params);
  }

  static async unStarQuestion(params) {
    return UserStarredDal.deleteByFilter(params);
  }

  static getAllUserStarred(params){
    const { index, value, skip, limit, filter } = params;
    return UserStarredDal.getAllUserStarred(index, value, { skip, limit }, filter);
  }

  static getAllUserStarredCount(params){
    const { index, value, filter } = params;
    return UserStarredDal.getAllUserStarred(index, value, null, filter, true);
  }

  static deleteUserStarred(params){
    return UserStarredDal.deleteById(params.id);
  }
}

module.exports = { UserStarredService };
