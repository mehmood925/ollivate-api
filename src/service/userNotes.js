const { UserNotesDal } = require('../dal/userNotes');

class UserNotesService {

  static async saveUserNotes(params) {
    return UserNotesDal.create(params);
  }
}

module.exports = { UserNotesService };
