const { UserDal } = require('../dal');
const { UserTagDal } = require('../dal/userTag');

class UserTagService {
  static async saveUserDomain(params) {
    await UserTagDal.create({
      user_id: params.user.id,
      tag_id: params.data.tagId,
      parent_id: params.data.parentId || null,
      status: params.data.status,
      total_questions: params.data.totalQuestions,
      tag_type: params.data.tagType,
      user_answer_count: params?.data.userAnswerCount || 0,
    });
    await UserTagService.handleUserOnbaordingStatus(params);
  }

  static async handleUserOnbaordingStatus(params) {
    if (
      (params.data && params.data.onboardingStatus !== undefined,
      params.data.onboardingStage !== undefined)
    ) {
      await UserDal.updateById(params.user.id, [
        {
          column: 'onboarding_status',
          value: params.data.onboardingStatus,
        },
        {
          column: 'onboarding_stage',
          value: params.data.onboardingStage,
        },
      ]);
    }
  }
}

module.exports = { UserTagService };
