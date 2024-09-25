const { CONSTANTS } = require('../constant/constant');
const { UserDal } = require('../dal');
const { TagDal } = require('../dal/tag');
const { UserTagDal } = require('../dal/userTag');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');

class UserTagService {
  static async saveUserTag(params) {
    const userTag = await UserTagDal.getDataByUserAndTagId({
      tagId: params.data.tagId,
      userId: params.user.id,
    });
    if (userTag) {
      throw new CustomError(ERROR_CODES.USER_TAG_ALREADY_EXISTS);
    }

    const tagData = await TagDal.getByIndex('id', params.data.tagId)
    await UserTagDal.create({
      user_id: params.user.id,
      tag_id: params.data.tagId,
      status: params.data.status,
      total_questions: params.data.totalQuestions,
      tag_type: params.data.tagType,
      user_answer_count: params?.data.userAnswerCount || 0,
      direct_dependents: tagData?.direct_children,
      completed_direct_dependents: params.data.tagType === CONSTANTS?.LESSON ? params.data.totalQuestions : 0
    });
    if(params?.data.status === CONSTANTS.COMPLETED) {
      await UserTagDal.updateCompleteDirectDes(params?.data?.tagId)
    }
    // await UserTagService.handleUserOnbaordingStatus(params);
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

  static async saveTopicStatus(params) {
    const { data, userId } = params;
    const updatedTopic = await UserTagDal.updateTagStatus(
      data.topicId,
      userId,
      'topic',
      CONSTANTS.COMPLETED,
    );
    if(updatedTopic) {
      const topics = await UserTagDal.getDataByParentId(
        userId,
        updatedTopic.parent_id,
        'topic',
      );
      await UserTagService.handleCategoryUpdation(topics, updatedTopic, userId);
      return true;
    }
    return false
    return updatedTopic
  }

  static async handleCategoryUpdation(topics, updatedTopic, userId) {
    if (UserTagService.areAllEntitiesCompleted(topics)) {
      const updatedCategory = await UserTagDal.updateTagStatus(
        updatedTopic.parent_id,
        userId,
        'category',
        CONSTANTS.COMPLETED,
      );
      const categories = await UserTagDal.getDataByParentId(
        userId,
        updatedCategory.parent_id,
        'category',
      );
      await UserTagService.handleDomainUpdation(
        categories,
        updatedCategory,
        userId,
      );
    }
  }

  static async handleDomainUpdation(categories, updatedCategory, userId) {
    if (UserTagService.areAllEntitiesCompleted(categories)) {
      await UserTagDal.updateTagStatus(
        updatedCategory.parent_id,
        userId,
        'domain',
        CONSTANTS.COMPLETED,
      );
    }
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
