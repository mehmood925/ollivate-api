const { UserDal } = require('../dal');
const { TagDal } = require('../dal/tag');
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

  static async listCourseCatalog(params) {
    const userTopics = await UserTagDal.listUserTopics(params.id, 'topic');
    const userCatalog = await Promise.all(
      userTopics.map(async (topic) => {
        const totalLevelCount = await TagDal.getLevelCount(topic.topic_tag_id);
        const completedLevelCount = await UserTagDal.getCompletedLevelCount(
          topic.topic_tag_id,
          'level',
          params.id,
          'completed',
        );
        return {
          ...topic,
          total_level_count: totalLevelCount,
          completed_level_count: completedLevelCount,
        };
      }),
    );

    return userCatalog;
  }
}

module.exports = { UserTagService };
