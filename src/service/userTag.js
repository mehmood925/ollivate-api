const { CONSTANTS } = require('../constant/constant');
const { UserDal } = require('../dal');
const { TagDal } = require('../dal/tag');
const { UserTagDal } = require('../dal/userTag');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');

class UserTagService {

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

  static areAllEntitiesCompleted(entities) {
    return entities.every((entity) => entity.status === CONSTANTS.COMPLETED);
  }

  static async listCatalogStats(params) {
    const { userId } = params;
    const domainsStats = await UserTagDal.listDomainsWithStats(userId);
    let categoriesStats;
    let topicsStats;
    if (params?.domainId) {
      categoriesStats = await UserTagDal.listCategoriesWithStats(
        userId,
        params.domainId,
      );
    }
    if (params?.categoryId) {
      topicsStats = await UserTagDal.listTopicsWithStats(
        userId,
        params.categoryId,
      );
    }
    return {
      domainsStats,
      categoriesStats,
      topicsStats,
    };
  }

  static async saveLevelStatus(params) {
    const { userId, levelId } = params;
    await UserTagDal.updateTagStatus(
      levelId,
      userId,
      'level',
      CONSTANTS.COMPLETED,
    );
    return true;
  }
}

module.exports = { UserTagService };
