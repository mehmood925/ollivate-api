const { CONSTANTS } = require('../constant/constant');
const { TagDal, CrnaTagDal } = require('../dal');
const { UserNotesDal } = require('../dal/userNotes');

class UserNotesService {

  static async saveUserNotes(params) {
    const userNote = await UserNotesDal.create(params);
    TagDal.incrementNotesCountById(params.tag_id, params.role);
    return userNote;
  }

  static async updateUserNotes(params, role) {
    const { id, ...data } = params;
 
    return UserNotesDal.updateById(id,
      Object.entries(data).map(([key, value]) => ({
        column: key,
        value: value,
      })),
      role
    );
  }

  static getNotesByIndex(params, role){
    const { index, value } = params;
    return UserNotesDal.getByIndex(index, value, role);
  }

  static getAllUserNotes(params){
    const { index, value, skip, limit, filter, search, role } = params;
    return UserNotesDal.getAllUserNotes(index, value, { skip, limit }, filter, search, role);
  }

  static getAllUserNotesCount(params){
    const { index, value, filter, search, role } = params;
    return UserNotesDal.getAllUserNotes(index, value, null, filter, search,role, true);
  }

  static deleteUserNotes(params, role){
    return UserNotesDal.deleteById(params.id, role);
  }

  static isTagQuestion(params, roleType) {
    return roleType === CONSTANTS.CRNA
      ? CrnaTagDal.isTagOfType(params.tag_id, 'question')
      : TagDal.isTagQuestion(params.tag_id);
  }

  static noteAlreadyExist(params){
    return UserNotesDal.getByUserIdAndTagId(params)
  }

  static getAllByFilter(params){
    const { filter, pagination, role=CONSTANTS.CRNA } = params;
    return UserNotesDal.getAllByFilter(filter,role, pagination)
  }
}

module.exports = { UserNotesService };
