const { ExamDal } = require('../dal/examsDal');
class ExamBuilderService {
  static async createExam(data, user) {
    try {

      const createExam = await ExamDal.createExamWithTags(
        data,
        user,
      );
      return createExam;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async deleteExam(examId, userId) {
    try {
      const deleteExam = await ExamDal.deleteExam(examId, userId);
      return deleteExam;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async getExams(filters) {
    try {
      const exams = await ExamDal.getExams(filters);
      return exams;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }

  static async getExamById(examId, userId) {
    try {
      const geUsertExamById = await ExamDal.getExamById(examId, userId);
      return geUsertExamById;
    } catch (error) {
      console.error('Error:', error);
      throw new Error(error.message);
    }
  }
}
module.exports = { ExamBuilderService };