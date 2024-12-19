const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async starQuestion(params) {
    return UserStarredDal.create(params);
  }
}

module.exports = { UserStarredService };
