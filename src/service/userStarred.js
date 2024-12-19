const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async starQuestion(params) {
    return UserStarredDal.create(params);
  }

  static async unStarQuestion(params) {
    return UserStarredDal.deleteByFilter(params);
  }
}

module.exports = { UserStarredService };
