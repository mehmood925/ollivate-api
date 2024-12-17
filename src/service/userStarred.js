const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async saveUserStarred(params) {
    return UserStarredDal.create(params);
  }
}

module.exports = { UserStarredService };
