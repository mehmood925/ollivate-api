const {
  DashboardQuestionStatisticsDal,
} = require('./dashboardQuestionStatistics');
const {
  CRNADashboardQuestionStatisticsDal,
} = require('./crnaDashboardQuestionStatistics');
const { OptionResponseSummaryDal } = require('./optionResponseSummary');
const { QuestionAnswerDal } = require('./questionAnswer');
const { QuestionMetaDataDal } = require('./questionMetaData');
const { QuestionOptionDal } = require('./questionOption');
const { QuestionResponseSummaryDal } = require('./questionResponseSummary');
const { TagDal } = require('./tag');
const { UploadHistoryDal } = require('./uploadHistory');
const { UserDal } = require('./user');
const { UserQuestionBacklogDal } = require('./userQuestionBacklog');
const { UserQuestionTimelineDal } = require('./userQuestionTimeline');
const { UserResponseDal } = require('./userResponse');
const { UserTagDal } = require('./userTag');
const { UserTokensDal } = require('./userTokens');
const { QuestDal } = require('./quest');
const { QuestTypeDal } = require('./questType');
const { UserQuestDal } = require('./userQuest');
const { RewardDal } = require('./reward');
const { RewardLogDal } = require('./rewardLog');
const { QuestStageDal } = require('./questStage');
const { StageValueDal } = require('./stageValue');
const { TransactionDal } = require('./transaction');
const { NotificationsDal } = require('./notifications');
const { RoleDal } = require('./role')
const { CrnaQuestionOptionDal } = require('./crnaQuestionOption')
const { CrnaTagDal } = require('./crnaTag');
const { CrnaUserNotesDal } = require('./crnaUserNotes')
const { CrnaUserStarredDal } = require('./crnaUserStarred')
const { CrnaUserTagDal } = require('./crnaUserTag')
const { CrnaUserQuestionBacklogDal } = require('./crnaUserQuestionBacklog')
const { CrnaUserQuestionTimelineDal } = require('./crnaUserQuestionTimeline')
const { CrnaUserResponseDal } = require('./crnaUserResponse')
const { CrnaUserQuestDal } = require('./crnaUserQuests')


// need to fix imports. will be done later.
module.exports = {
  DashboardQuestionStatisticsDal,
  CRNADashboardQuestionStatisticsDal,
  OptionResponseSummaryDal,
  QuestionAnswerDal,
  QuestionMetaDataDal,
  QuestionOptionDal,
  QuestionResponseSummaryDal,
  TagDal,
  UploadHistoryDal,
  UserDal,
  UserQuestionBacklogDal,
  UserQuestionTimelineDal,
  UserResponseDal,
  UserTagDal,
  UserTokensDal,
  QuestDal,
  QuestTypeDal,
  UserQuestDal,
  RewardDal,
  RewardLogDal,
  TransactionDal,
  QuestStageDal,
  StageValueDal,
  NotificationsDal,
  RoleDal,
  CrnaQuestionOptionDal,
  CrnaTagDal,
  CrnaUserNotesDal,
  CrnaUserStarredDal,
  CrnaUserTagDal,
  CrnaUserQuestionBacklogDal,
  CrnaUserQuestionTimelineDal,
  CrnaUserResponseDal,
  CrnaUserQuestDal
};
