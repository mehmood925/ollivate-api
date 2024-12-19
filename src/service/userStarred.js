const { UserStarredDal } = require("../dal/userStarred");

class UserStarredService {

  static async starQuestion(params) {
    return UserStarredDal.create(params);
  }

  static async unStarQuestion(params) {
    return UserStarredDal.deleteByFilter(params);
  }

  static getAllUserStarred(params){
    const { index, value, skip, limit, search } = params;
    return UserStarredDal.getAllByIndex(index, value, { skip, limit }, search);
  }

  // static deleteUserNotes(params){
  //   return UserNotesDal.deleteById(params.id);
  // }
}

module.exports = { UserStarredService };
