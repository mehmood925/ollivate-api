const { TagDal } = require('../dal/tag');
const { CONSTANTS } = require('../constant/constant');
const { getSpacedRepetitionQuestions } = require('../utils/spaceRepitition');
const {
  shuffleList,
  shuffleLevel,
  shuffleAndReturnList,
} = require('../utils/shuffle');
const { uploadFileToS3, deleteFromS3, uploadPdfToS3FromBuffer, getCleanFileName } = require('../utils/s3BucketConfig');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const {
  UserDal,
  UserQuestionBacklogDal,
  CrnaTagDal,
  CrnaUserTagDal,
  CrnaUserStarredDal,
  CrnaUserNotesDal,
  CrnaUserQuestionBacklogDal,
  CrnaQuestionOptionDal,
} = require('../dal');
const { QuestionOptionDal } = require('../dal/questionOption');
const { QuestionAnswerDal } = require('../dal/questionAnswer');
const { validateFile } = require('../utils/s3BucketConfig');
const {
  QuestionResponseSummaryDal,
} = require('../dal/questionResponseSummary');
const { OptionResponseSummaryDal } = require('../dal/optionResponseSummary');
const { UserTagDal } = require('../dal/userTag');
const { logger } = require('../utils/logger');
const { UserStarredDal } = require('../dal/userStarred');
const { UserNotesDal } = require('../dal/userNotes');
const RedisCache = require('../utils/cache');
const { checkMembership } = require('../utils/heart');
const { getUserRole } = require('../utils/authorization');
const { getRemainingDays } = require('../utils/evaluationForm');
const axios = require('axios');
const constant = require('../constant/constant');
const { ConversationRelay } = require('twilio/lib/twiml/VoiceResponse');
const { TempFileService } = require('./tempFile');
const { getDefaultTargetRole } = require('../utils/common');
const { v4: uuidv4 } = require('uuid');
const errorMessages = require('../constant/error-messages');
const { checkAndExpireTrial } = require('../utils/handleFreeTrial');

class TagService {
  static async isValidUrl(url) {
    if (!url || url.trim() === '') return false;
    try {
      const response = await axios.head(url, { timeout: 5000 });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  static async tagReport() {
    const records = await TagDal.tagReport();
    console.log({ records: records.length });
    let urlCount = 0;
    let curruptedUrls = [];
    let count = 0;
    for (let item of records) {
      count += 1;
      console.log('==============');
      console.log({ records: records.length });
      console.log({ count });
      console.log({ urlCount });
      console.log({ curruptedUrls: curruptedUrls.length });
      const results = {};

      if (item.icon && item.icon.trim() !== '') {
        results.icon = await this.isValidUrl(item.icon);
        urlCount += 1;
        if (results.icon === false) {
          curruptedUrls.push(item.icon);
        }
      } else {
        results.icon = null;
      }

      if (item.hint_url && item.hint_url.trim() !== '') {
        results.hint_url = await this.isValidUrl(item.hint_url);
        urlCount += 1;
        if (results.hint_url === false) {
          curruptedUrls.push(item.hint_url);
        }
      } else {
        results.hint_url = null;
      }

      if (item.rationale_url && item.rationale_url.trim() !== '') {
        results.rationale_url = await this.isValidUrl(item.rationale_url);
        urlCount += 1;
        if (results.rationale_url === false) {
          curruptedUrls.push(item.rationale_url);
        }
      } else {
        results.rationale_url = null;
      }
      item.status = results;
    }
    const failedStatus = records.filter((item) => {
      return Object.values(item.status).some((val) => val === false);
    });
    return {
      total_questions: records.length,
      total_images: urlCount,
      currupted_or_deleted_images: curruptedUrls.length,
      currupted_urls: curruptedUrls,
      question_data_with_currupted_urls: failedStatus,
    };
    // total number of images in database
    // total questions that have images
    // total currupted images number
    // currupted images array
  }

  static async listByType(params, loggedUser) {
    const { type, targetRole } = params
    if (targetRole === CONSTANTS.SRNA) {
      return TagDal.getAllByIndex('type', type, loggedUser.role);
    } else if (targetRole === CONSTANTS.CRNA) {
      return CrnaTagDal.getAllByIndex('type', type, loggedUser.role);
    }
  }

  static async listDataByParentAndType(params) {
    let response =  await TagDal.getDataByParentAndType(
      params.parentId,
      params.type,
      params.user.role_title,
      params.targetRole,
    );

    if (params.type === CONSTANTS.CATEGORY && params.user.role_title !== CONSTANTS.ROLE_ADMIN) {
      const filtered = response.filter(
        item => !(item.title?.toLowerCase().startsWith('start here') && item.type === 'category')
      );
      return filtered;
    }
    return response;
  }

  static async listQuestionsByLesson(params) {
    const { lessonId, userId, roleId } = params;
    const pong = await RedisCache.ping();
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, ===========================================`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    const { title: userRole } = await getUserRole(roleId);
    let response = null;
    if (userRole === CONSTANTS.ROLE_SRNA) {
      response = await TagDal.verifyTagExistance([
        { id: lessonId, type: CONSTANTS.LESSON },
      ]);
    } else if (userRole === CONSTANTS.ROLE_CRNA) {
      response = await CrnaTagDal.verifyTagExistance([
        { id: lessonId, type: CONSTANTS.LESSON },
      ]);
    }

    if (!response) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
    const lesson = userRole === CONSTANTS.ROLE_SRNA ? await TagDal.getTagAndTagTagRel(lessonId) : await CrnaTagDal.getTagAndTagTagRel(lessonId);
    if (lesson.version === 'revised') {
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, processing revised lesson`,
      );
      return await this.listRevisedLesson(userId, lessonId);
    }

    let cacheQuestions = await RedisCache.get(
      CONSTANTS.CACHE_LESSON,
      `${userId}:${lessonId}`,
    );
    logger.info('***** cache questions ')
    logger.info(cacheQuestions)
    let questions = [];
    let parsedObj;
    if (!cacheQuestions) {
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions not found in cache`,
      );
      let newQuestions = [];
      if (userRole === CONSTANTS.ROLE_SRNA) {
        newQuestions = await TagDal.listQuestionsByLesson(lessonId);
        //if no question found
        if(newQuestions.length === 0) {
          logger.info('******* new questions not found *******')
          logger.info(newQuestions)
          const { spacedRepititionQuestions, length } =
          await getSpacedRepetitionQuestions({
            userId,
            spacedRepititionLimit: 1,
          });
          logger.info('****** space repetition questions found *******')
          logger.info(spacedRepititionQuestions)
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, fetched user questions from backlog when no active question found in lesson length: ${spacedRepititionQuestions.length}`,
          );
          if(length > 0) {
            logger.info('****** space repetition question length greater than 0 ****')
            newQuestions = spacedRepititionQuestions
            logger.info('NEW QUESTIONS ')
            logger.info(newQuestions)
          }
          
        }
      } else if (userRole === CONSTANTS.ROLE_CRNA) {
        newQuestions = await CrnaTagDal.listQuestionsByLesson(lessonId);
      }

      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, fretched new questions length: ${newQuestions.length}`,
      );
      const processedNewQuestions = await this.processQuestionList(
        newQuestions,
        userId,
        userRole,
      );

      let processedRevisedQuestions = [];
      if (userRole === CONSTANTS.ROLE_SRNA) {
        const { spacedRepititionQuestions, length } =
          await getSpacedRepetitionQuestions({
            userId,
            spacedRepititionLimit: 2,
          });
        logger.info(
          `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, fetched revised questions length: ${spacedRepititionQuestions.length}`,
        );
        if (length > 0) {
          processedRevisedQuestions = await this.processQuestionList(
            spacedRepititionQuestions,
            userId,
            userRole,
          );
        }
      }

      questions = [...processedNewQuestions, ...processedRevisedQuestions];
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, combined questions length: ${questions.length}`,
      );
      questions = questions.filter((obj, index, self) => {
        const duplicates = self.filter(
          (item) => item.questionId === obj.questionId,
        );
        if (duplicates.length > 1) {
          return obj.questionVersion !== 'revised';
        }
        return true;
      });
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, finalised questions length after removing duplicates: ${questions.length}`,
      );
      RedisCache.set(CONSTANTS.CACHE_LESSON, `${userId}:${lessonId}`, {
        totalQuestions: questions.length,
        answeredQuestions: questions.filter((obj) => obj.isAttemptedCorrect)
          .length,
        progress:
          (questions.filter((obj) => obj.isAttemptedCorrect).length /
            questions.length) *
          100,
        questions,
      });
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions saved in cache`,
      );
    } else {
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions exist in cache`,
      );
      parsedObj = JSON.parse(cacheQuestions);
      if (!parsedObj.isSync) {
        cacheQuestions = parsedObj.questions;
        logger.info(
          `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions length: ${cacheQuestions.length}`,
        );
        if (cacheQuestions.some((q) => q.questionVersion === 'revised')) {
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions contain revised questions`,
          );
          questions = [...cacheQuestions];
          questions = await this.refreshQuestionList(
            questions,
            userId,
            userRole,
          );
          RedisCache.set(CONSTANTS.CACHE_LESSON, `${userId}:${lessonId}`, {
            totalQuestions: questions.length,
            answeredQuestions: questions.filter((obj) => obj.isAttemptedCorrect)
              .length,
            progress:
              (questions.filter((obj) => obj.isAttemptedCorrect).length /
                questions.length) *
              100,
            questions,
          });
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions updated in cache`,
          );
        } else {
          //if (!parsedObj.isSync) {
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, cache questions does not contain revised questions`,
          );
          let processedRevisedQuestions = [];
          if (userRole === CONSTANTS.ROLE_SRNA) {
            const { spacedRepititionQuestions, length } =
              await getSpacedRepetitionQuestions({
                userId,
                spacedRepititionLimit: 2,
              });
            logger.info(
              `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, fetched revised questions length: ${spacedRepititionQuestions.length}`,
            );
            if (length > 0) {
              processedRevisedQuestions = await this.processQuestionList(
                spacedRepititionQuestions,
                userId,
              );
            }
          }
          questions = [...cacheQuestions, ...processedRevisedQuestions];
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, combined questions length: ${questions.length}`,
          );
          questions = questions.filter((obj, index, self) => {
            const duplicates = self.filter(
              (item) => item.questionId === obj.questionId,
            );
            if (duplicates.length > 1) {
              return obj.questionVersion !== 'revised';
            }
            return true;
          });
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, finalised questions length after removing duplicates: ${questions.length}`,
          );
          questions = await this.refreshQuestionList(
            questions,
            userId,
            userRole,
          );
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, questions refreshed`,
          );
          RedisCache.set(CONSTANTS.CACHE_LESSON, `${userId}:${lessonId}`, {
            totalQuestions: questions.length,
            answeredQuestions: questions.filter((obj) => obj.isAttemptedCorrect)
              .length,
            progress:
              (questions.filter((obj) => obj.isAttemptedCorrect).length /
                questions.length) *
              100,
            questions,
          });
          logger.info(
            `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, questions updated in cache`,
          );
          //}
        }
      }
    }
    const shuffledQuestions = shuffleAndReturnList(questions);
    const responseObject = {
      totalQuestions: parsedObj?.isSync ? 8 : questions.length,
      answeredQuestions: parsedObj?.isSync
        ? 8
        : questions.filter((obj) => obj.isAttemptedCorrect).length,
      progress: parsedObj?.isSync
        ? 100
        : (questions.filter((obj) => obj.isAttemptedCorrect).length /
          questions.length) *
        100,
      correctlyAnsweredQuestions: shuffledQuestions.filter(
        (obj) => obj.isAttemptedCorrect,
      ),
      incorrectlyAnsweredQuestions: shuffledQuestions.filter(
        (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
      ),
      notAnsweredQuestions: shuffledQuestions.filter((obj) => !obj.isAttempted),
      lessonXp: parsedObj?.isSync
        ? 160
        : shuffledQuestions
          .filter((obj) => obj.isAttemptedCorrect)
          .reduce((sum, obj) => sum + obj.xp_achieved, 0),
    };
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning totalQuestions: ${responseObject.totalQuestions}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning answeredQuestions: ${responseObject.answeredQuestions}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning progress: ${responseObject.progress}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, returning lessonXp: ${responseObject.lessonXp}`,
    );
    return responseObject;
  }

  static async listRevisedLesson(userId, lessonId) {
    let processedRevisedLesson = [];
    let revisedLesson = await RedisCache.get(
      CONSTANTS.CACHE_REVISED_LESSON,
      `${userId}:${lessonId}`,
    );
    if (!revisedLesson) {
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions not found in cache`,
      );
      const { spacedRepititionQuestions } = await getSpacedRepetitionQuestions({
        userId,
        spacedRepititionLimit: 10,
      });
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised questions length: ${spacedRepititionQuestions.length}`,
      );
      if (spacedRepititionQuestions.length > 0) {
        processedRevisedLesson = await this.processQuestionList(
          spacedRepititionQuestions,
          userId,
        );
        processedRevisedLesson = await this.refreshQuestionList(
          processedRevisedLesson,
          userId,
        );
      }
      const cacheObj = {
        totalQuestions: processedRevisedLesson.length,
        answeredQuestions: 0,
        progress: processedRevisedLesson.length === 0 ? 100 : 0,
        questions: processedRevisedLesson,
      };
      RedisCache.set(
        CONSTANTS.CACHE_REVISED_LESSON,
        `${userId}:${lessonId}`,
        cacheObj,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions saved in cache`,
      );
      const responseObject = {
        totalQuestions: cacheObj.totalQuestions,
        answeredQuestions: cacheObj.answeredQuestions,
        progress: cacheObj.progress,
        correctlyAnsweredQuestions: cacheObj.questions.filter(
          (obj) => obj.isAttemptedCorrect,
        ),
        incorrectlyAnsweredQuestions: cacheObj.questions.filter(
          (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
        ),
        notAnsweredQuestions: cacheObj.questions.filter(
          (obj) => !obj.isAttempted,
        ),
        lessonXp: cacheObj.questions
          .filter((obj) => obj.isAttemptedCorrect)
          .reduce((sum, obj) => sum + obj.xp_achieved, 0),
      };
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning totalQuestions: ${responseObject.totalQuestions}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning answeredQuestions: ${responseObject.answeredQuestions}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning progress: ${responseObject.progress}`,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning lessonXp: ${responseObject.lessonXp}`,
      );
      return responseObject;
    }
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions exist in cache`,
    );
    revisedLesson = JSON.parse(revisedLesson);
    if (!revisedLesson.isSync) {
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions length: ${revisedLesson.questions.length}`,
      );
      revisedLesson.questions = await this.refreshQuestionList(
        revisedLesson.questions,
        userId,
      );
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions refreshed`,
      );
      RedisCache.set(CONSTANTS.CACHE_REVISED_LESSON, `${userId}:${lessonId}`, {
        totalQuestions: revisedLesson.questions.length,
        answeredQuestions: revisedLesson.questions.filter(
          (obj) => obj.isAttemptedCorrect,
        ).length,
        progress: revisedLesson?.isSync
          ? 100
          : revisedLesson.questions.length === 0
            ? 100
            : (revisedLesson.questions.filter((obj) => obj.isAttemptedCorrect)
              .length /
              revisedLesson.questions.length) *
            100,
        questions: revisedLesson.questions,
      });
      logger.info(
        `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised cache questions updated in cache`,
      );
    }
    const responseObject = {
      totalQuestions: revisedLesson?.isSync ? 10 : revisedLesson.totalQuestions,
      answeredQuestions: revisedLesson?.isSync
        ? 10
        : revisedLesson.answeredQuestions,
      progress: revisedLesson?.isSync
        ? 100
        : revisedLesson.totalQuestions === 0
          ? 100
          : revisedLesson.progress,
      correctlyAnsweredQuestions: revisedLesson.questions.filter(
        (obj) => obj.isAttemptedCorrect,
      ),
      incorrectlyAnsweredQuestions: revisedLesson.questions.filter(
        (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
      ),
      notAnsweredQuestions: revisedLesson.questions.filter(
        (obj) => !obj.isAttempted,
      ),
      lessonXp: revisedLesson?.isSync
        ? 200
        : revisedLesson.questions
          .filter((obj) => obj.isAttemptedCorrect)
          .reduce((sum, obj) => sum + obj.xp_achieved, 0),
    };
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning totalQuestions: ${responseObject.totalQuestions}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning answeredQuestions: ${responseObject.answeredQuestions}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning progress: ${responseObject.progress}`,
    );
    logger.info(
      `API >> List Questions >> userId: ${userId}, lessonId: ${lessonId}, revised returning lessonXp: ${responseObject.lessonXp}`,
    );
    return responseObject;
  }

  static async processQuestionList(
    questions,
    userId,
    userRole = CONSTANTS.ROLE_SRNA,
  ) {
    return await Promise.all(
      questions.map(async (question) => {
        let isStarred = false;
        let notes = [];
        let starredData = null,
          questionNotes = null;
        if (userRole === CONSTANTS.ROLE_SRNA) {
          starredData = await UserStarredDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
        } else if (userRole === CONSTANTS.ROLE_CRNA) {
          starredData = await CrnaUserStarredDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
        }

        if (userRole === CONSTANTS.ROLE_SRNA) {
          questionNotes = await UserNotesDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
        } else if (userRole === CONSTANTS.ROLE_CRNA) {
          questionNotes = await CrnaUserNotesDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
        }

        if (starredData) isStarred = true;
        if (questionNotes) notes = questionNotes;

        return {
          questionId: question.question_id,
          questionTitle: question.question_title,
          reference: question.reference,
          questionType: question.question_type,
          statement: question.statement,
          icon: question.icon,
          hintUrl: question.hint_url,
          rationaleUrl: question.rationale_url,
          metadataStatus: question.metadata_status,
          hint: question.hint,
          rational: question.rational,
          options: question.options,
          questionImage: question.icon,
          questionVersion: question.question_version,
          isStarred,
          notes,
          isAttempted: false,
          isAttemptedCorrect: false,
          xp_achieved: 0,
          ...(question?.lesson_id && { lessonId: question.lesson_id }),
        };
      }),
    );
  }

  static async refreshQuestionList(
    questions,
    userId,
    userRole = CONSTANTS.ROLE_SRNA,
  ) {
    return await Promise.all(
      questions.map(async (question) => {
        let _question = null,
          starredData = null,
          questionNotes = null;
        if (userRole === CONSTANTS.ROLE_SRNA) {
          _question = await TagDal.getByIndexWithOptions(
            'id',
            question.questionId,
          );
        } else if (userRole === CONSTANTS.ROLE_CRNA) {
          _question = await CrnaTagDal.getByIndexWithOptions(
            'id',
            question.questionId,
          );
        }

        if (userRole === CONSTANTS.ROLE_SRNA) {
          starredData = await UserStarredDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.questionId,
          });
        } else if (userRole === CONSTANTS.ROLE_CRNA) {
          starredData = await CrnaUserStarredDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.questionId,
          });
        }

        if (userRole === CONSTANTS.ROLE_SRNA) {
          questionNotes = await UserNotesDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.questionId,
          });
        } else if (userRole === CONSTANTS.ROLE_CRNA) {
          questionNotes = await CrnaUserNotesDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.questionId,
          });
        }

        question.questionTitle = _question.title;
        question.statement = _question.title;
        question.icon = _question.icon ? _question.icon : '';
        question.hintUrl = _question.images_url?.hintUrl
          ? _question.images_url?.hintUrl
          : '';
        question.rationaleUrl = _question.images_url?.rationaleUrl
          ? _question.images_url?.rationaleUrl
          : '';
        question.hint = _question.hint;
        question.rational = _question.rationale;
        question.isStarred = starredData ? true : false;
        question.notes = questionNotes ? questionNotes : [];
        question.reference = _question.reference;
        question.options = _question.options;
        
        return question;
      }),
    );
  }

  static async processCacheQuestionList(questions, userId) {
    return await Promise.all(
      questions.map(async (question) => {
        let isStarred = false;
        let notes = [];

        const starredData = await UserStarredDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: question.questionId,
        });
        if (starredData) isStarred = true;

        const questionNotes = await UserNotesDal.getByUserIdAndTagId({
          user_id: userId,
          tag_id: question.questionId,
        });
        if (questionNotes) notes = questionNotes;

        return {
          questionId: question.questionId,
          questionTitle: question.questionTitle,
          reference: question.reference,
          questionType: question.questionType,
          statement: question.statement,
          imageUrl: question.imageUrl,
          metadataStatus: question.metadataStatus,
          hint: question.hint,
          rational: question.rational,
          options: question.options,
          questionImage: question.questionImage,
          questionVersion: question.questionVersion,
          isStarred,
          notes,
          isAttempted: question.isAttempted,
          isAttemptedCorrect: question.isAttemptedCorrect,
        };
      }),
    );
  }

  static async userStats(params) {
    const _user = await UserDal.getByIndex('id', params.user.id);
    return {
      streakDays: _user.streak_days,
      xpAchieved: _user.xp_achieved,
      heart: _user.heart,
      isPremium: _user.is_premium,
      isAanaVerified: _user.aana_status === CONSTANTS.AANA_USER_STATUSES.VERIFIED,
      ceCredits: _user.ce_credits,
      aanaId: _user.aana_id,
      freeTrialAvailed: _user.free_trial_availed,
      trialStartDate: _user.trial_start_date,
      trialEndDate: _user.trial_end_date,
      free_trial_status: _user.free_trial_status
    };
  }

  static async processDomainProgress(params) {
    const stats = await TagDal.getTopicHierarchyAndCompletionDetails(
      params.topicId,
      params.user.id,
    );
    const {
      topic_title,
      category_title,
      domain_title,
      domain_answer_count,
      domain_total_questions,
    } = stats;

    let completionPercentage = 0;
    if (domain_total_questions > 0) {
      completionPercentage =
        (domain_answer_count / domain_total_questions) * 100;
    }
    const dashboardStats = {
      topicTitle: topic_title,
      categoryTitle: category_title,
      domainTitle: domain_title,
      completionPercentage,
    };
    return dashboardStats;
  }

  static processLevelsAndLessons(lessons, levels) {
    const lessonsByLevel = lessons.reduce((acc, lesson) => {
      if (!acc[lesson.parent_id]) {
        acc[lesson.parent_id] = [];
      }
      acc[lesson.parent_id].push(lesson);
      return acc;
    }, {});

    const levelsWithSortedLessons = levels.map((level) => ({
      ...level,
      lessons: lessonsByLevel[level.tag_id] || [],
    }));

    levelsWithSortedLessons.sort((a, b) =>
      a.tag_title.localeCompare(b.tag_title),
    );

    levelsWithSortedLessons.forEach((level) => {
      level.lessons.sort((a, b) => a.tag_title.localeCompare(b.tag_title));
    });
    return levelsWithSortedLessons;
  }

  // static async getLessonsByLevels(levels, params) {
  //   const levelIds = levels.map((level) => level.tag_id);
  //   const lessons = await TagDal.getLessonsByLevel(levelIds, params.user.id);
  //   return lessons;
  // }

  static async createDomain(req) {
    const { name } = req.query;
    const { loggedUser } = req.headers;

    const existingDomain = await TagDal.getDomainByName(name);
    if (existingDomain) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }

    const existingDomainRel = await TagDal.fetchRelByPathAndType({
      path: name,
      type: CONSTANTS.DOMAIN,
    });
    if (existingDomainRel) {
      throw new CustomError(ERROR_CODES.RECORD_ALREADY_EXISTS_IN_REL);
    }

    let domainObj = {
      title: name,
      type: CONSTANTS.DOMAIN,
      total_no_of_questions: 0,
      status: CONSTANTS.ACTIVE,
      icon: null,
      linked_xp: 0,
      created_by: loggedUser.id,
      updated_by: loggedUser.id,
    };
    if (req.file) {
      const isFilePassed = await validateFile(req.file.buffer, req.file.originalname)
      if (isFilePassed) {
        domainObj.icon = await uploadFileToS3(req.file);
      } else {
        throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);
      }
    }
    const domain = await TagDal.createDomain(domainObj);
    return domain;
  }

  static async listConsoleDomains(params) {
    params.type = CONSTANTS.DOMAIN;
    const query = TagDal.generateListConsoleDomainsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        //if (tag.type === CONSTANTS.DOMAIN) {
          if (tag.icon) {
            const res = tag.icon?.split('_9e550abf5adb_');
            tag.file_name = res[1];
          } else {
            tag.file_name = null;
          }
        //}
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        return tag;
      }),
    );

    return result;
  }

  static async updateDomain(req) {
    const { loggedUser } = req.headers;
    const { id, name, status } = req.query;
    const domain = await TagDal.getDomainById(id);
    if (domain.title !== name) {
      const existingDomain = await TagDal.getDomainByName(name);
      if (existingDomain) throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    let url = domain.icon;
    if (req.file) {
      const isFilePassed = await validateFile(req.file.buffer, req.file.originalname)
      if (isFilePassed) {
        if (url) await deleteFromS3(url);
        url = await uploadFileToS3(req.file);
      } else throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);
    }
    await TagDal.updateById(id, [
      {
        column: 'title',
        value: name,
      },
      {
        column: 'status',
        value: status,
      },
      {
        column: 'icon',
        value: url,
      },
      {
        column: 'updated_by',
        value: loggedUser.id,
      },
    ]);
    return true;
  }

  static async createCategory(params) {
    const { name, domainId, loggedUser } = params;
    const existingCategory = await TagDal.getCategoryByName(name);
    if (existingCategory) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    const domain = await TagDal.getDomainById(domainId);
    if (!domain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    const category = await TagDal.createCategory({
      category: {
        title: name,
        type: CONSTANTS.CATEGORY,
        total_no_of_questions: 0,
        status: CONSTANTS.ACTIVE,
        icon: null,
        abbreviation: name,
        linked_xp: 0,
        created_by: loggedUser.id,
        updated_by: loggedUser.id,
      },
      domain,
    });
    return category;
  }
    static async createCrnaCategory(params) {
    const { name, loggedUser } = params;
    const existingCategory = await CrnaTagDal.getCategoryByName(name);
    if (existingCategory) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    const category = await CrnaTagDal.createCrnaCategory({
      category: {
        title: name,
        type: CONSTANTS.CATEGORY,
        total_no_of_questions: 0,
        status: CONSTANTS.ACTIVE,
        icon: null,
        abbreviation: name,
        linked_xp: 0,
        created_by: loggedUser.id,
        updated_by: loggedUser.id,
      },
    });
    return category;
  }

  static async listConsoleCategories(params) {
    params.type = CONSTANTS.CATEGORY;
    const query = TagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        tag.parent = await TagDal.getNameById(tag.parent_id);
        return tag;
      }),
    );
    return result;
  }

   static async listConsoleCrnaCategories(params) {
    params.type = CONSTANTS.CATEGORY;
    const query = CrnaTagDal.generateListConsoleTagsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    result.rows = await Promise.all(
      result.rows.map(async (tag) => {
        if (tag.created_by) {
          tag.created_by = await UserDal.getNameById(tag.created_by);
        }
        if (tag.updated_by) {
          tag.updated_by = await UserDal.getNameById(tag.updated_by);
        }
        // tag.parent = await TagDal.getNameById(tag.parent_id);
        return tag;
      }),
    );
    return result;
  }
   

  static async getFilterDropdownData(params) {
    params.page = 1;
    params.limit = 100;
    let domainsDropdown = null;
    let categoryDropdown = null;
    if (
      params.type === CONSTANTS.DOMAIN ||
      params.type === CONSTANTS.CATEGORY ||
      params.type === CONSTANTS.TOPIC ||
      params.type === CONSTANTS.QUESTION
    ) {
      const adminList = await UserDal.listAllAdmins(params);
      const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
      const creationTimeRange = await TagDal.getFirstAndLastEntry(params);
      const titles = await TagDal.getDropdownTitles(params);
      if (params.type === CONSTANTS.CATEGORY) {
        domainsDropdown = await TagDal.getDropdownTitles({
          ...params,
          type: CONSTANTS.DOMAIN,
        });
      }
      if (params.type === CONSTANTS.TOPIC) {
        categoryDropdown = await TagDal.getDropdownTitles({
          ...params,
          type: CONSTANTS.CATEGORY,
        });
      }
      return {
        consoleManagementType: params.type,
        titles,
        status,
        domainsDropdown,
        categoryDropdown,
        adminList,
        creationTimeRange,
      };
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async getFilterDropdownDataCrna(params) {
    params.page = 1;
    params.limit = 100;
    let categoryDropdown = null;
    if (
      params.type === CONSTANTS.CATEGORY ||
      params.type === CONSTANTS.TOPIC ||
      params.type === CONSTANTS.QUESTION
    ) {
      const adminList = await UserDal.listAllAdmins(params);
      const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
      const creationTimeRange = await CrnaTagDal.getFirstAndLastEntry(params);
      const titles = await CrnaTagDal.getDropdownTitles(params);
      if (params.type === CONSTANTS.TOPIC) {
        categoryDropdown = await CrnaTagDal.getDropdownTitles({
          ...params,
          type: CONSTANTS.CATEGORY,
        });
      }
      return {
        consoleManagementType: params.type,
        titles,
        status,
        categoryDropdown,
        adminList,
        creationTimeRange,
      };
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }




  static async updateCategory(params) {
    const { id, name, status, domainId, loggedUser } = params;
    const category = await TagDal.getCategoryById(id);
    if (category) {
      category.record_id = category.id;
      category.id = category.tag_id;

      let tagSearchIndex = category.tag_search_index;

      if (category.title !== name) {
        const existingCategory = await TagDal.getCategoryByName(name);
        if (existingCategory)
          throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
      }

      if (domainId !== category.parent_id) {
        const toDomain = await TagDal.getDomainById(domainId);
        if (!toDomain) {
          throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
        }

        const fromDomain = await TagDal.getDomainById(category.parent_id);
        if (!fromDomain) {
          throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
        }

        await TagDal.updateById(toDomain.id, [
          {
            column: 'total_no_of_questions',
            value:
              toDomain.total_no_of_questions + category.total_no_of_questions,
          },
        ]);
        await TagDal.updateById(fromDomain.id, [
          {
            column: 'total_no_of_questions',
            value:
              fromDomain.total_no_of_questions - category.total_no_of_questions,
          },
        ]);
      }

      await TagDal.updateById(id, [
        {
          column: 'title',
          value: name,
        },
        {
          column: 'status',
          value: status,
        },
        {
          column: 'updated_by',
          value: loggedUser.id,
        },
      ]);

      await TagDal.updateTagRelById(category.record_id, [
        {
          column: 'parent_id',
          value: domainId,
        },
        {
          column: 'tag_search_index',
          value: tagSearchIndex,
        },
      ]);
      return true;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }


  static async updateCrnaCategory(params) {
  const { id, name, status, loggedUser, roleType } = params;

  const category = await CrnaTagDal.getCategoryById(id,roleType);
  if (!category) {
    throw new CustomError(ERROR_CODES.INVALID_DATA);
  }

  category.record_id = category.id;
  category.id = category.tag_id;

  let tagSearchIndex = category.tag_search_index;

  // Check if name is changing and validate uniqueness
  if (category.title !== name) {
    const existingCategory = await CrnaTagDal.getCategoryByName(name);
    if (existingCategory) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }
    tagSearchIndex = name; // update search index if name changed
  }

  // Update crna_tag (the main category record)
  await CrnaTagDal.updateById(id, [
    {
      column: 'title',
      value: name,
    },
    {
      column: 'status',
      value: status,
    },
    {
      column: 'updated_by',
      value: loggedUser.id,
    },
  ]);

  // Update crna_tag_tag_rel (only search index — no parent_id update needed)
  await CrnaTagDal.updateTagRelById(category.record_id, [
    {
      column: 'tag_search_index',
      value: tagSearchIndex,
    },
  ]);

  return true;
}



  static async createTopic(params) {
    const { name, categoryId, loggedUser, roleType, horizontal_pdf, vertical_pdf  } = params;

    const dal = roleType === CONSTANTS.CRNA ? CrnaTagDal : TagDal;

    const existance = await dal.verifyTagExistance([
      { id: categoryId, type: 'category' },
    ]);

    if (!existance) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }

    const existingTopic = await TagDal.getTopicByName(name, roleType);
    if (existingTopic) {
      throw new CustomError(ERROR_CODES.USE_DIFFERENT_NAME);
    }

    const category = await TagDal.getCategoryById(categoryId, roleType);
    if (!category) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    const topicPayload = {
      topic: {
        title: name,
        type: CONSTANTS.TOPIC,
        total_no_of_questions: 0,
        status: CONSTANTS.ACTIVE,
        icon: null,
        abbreviation: name,
        linked_xp: 0,
        created_by: loggedUser.id,
        updated_by: loggedUser.id,
      },
      category,
    };

    if (roleType === CONSTANTS.CRNA) {
  // horizontal_pdf
  const isHorizontalValid = await validateFile(horizontal_pdf.buffer, horizontal_pdf.originalname);
  if (!isHorizontalValid) throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);

  const horizontalKey = `crna/topic/${getCleanFileName({ file: horizontal_pdf, name, type: 'horizontal_url' })}`;
  
  const horizontalUrl = await uploadPdfToS3FromBuffer(horizontal_pdf.buffer, horizontalKey, horizontal_pdf.mimetype);
  topicPayload.topic.content = {
    horizontal_url: horizontalUrl
  }

  // vertical_pdf
  const isVerticalValid = await validateFile(vertical_pdf.buffer, vertical_pdf.originalname);
  if (!isVerticalValid) throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);

  const verticalKey   = `crna/topic/${getCleanFileName({ file: vertical_pdf, name, type: 'vertical_url' })}`;
  const verticalUrl = await uploadPdfToS3FromBuffer(vertical_pdf.buffer, verticalKey, vertical_pdf.mimetype);
  topicPayload.topic.content.vertical_url = verticalUrl;

  return await CrnaTagDal.createCrnaTopic(topicPayload);
}else {
      const domain = await TagDal.getDomainById(category.parent_id);
      if (!domain) {
        throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
      }
      topicPayload.domain = domain;
      return await TagDal.createTopic(topicPayload);
    }
  }


  static async listConsoleTopics(params) {
    
    params.type = CONSTANTS.TOPIC;
    const { categoryId } = params.filters;
    let categories = [];

    if (categoryId !== null) {
      categories =
        categoryId &&
        categoryId.map((category) => {
          return { id: category, type: 'category' };
        });
    }

    
    const dal = params.roleType === CONSTANTS.CRNA ? CrnaTagDal : TagDal;
    const existance = await dal.verifyTagExistance(categories);
    if (existance) {
      const query = dal.generateListConsoleTagsQuery(params);
      const result = await dal.fetchByQuery(query);
      result.rows = await Promise.all(
        result.rows.map(async (tag) => {
          if (tag.created_by !== null && tag.created_by !== undefined) {
            tag.created_by = await UserDal.getNameById(tag.created_by);
          }
          if (tag.updated_by !== null && tag.updated_by !== undefined) {
            tag.updated_by = await UserDal.getNameById(tag.updated_by);
          }
          tag.parent = await dal.getNameById(tag.parent_id);
          return tag;
        }),
      );
      return result;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async getTopicById(params) {
    const dal = params.roleType === CONSTANTS.CRNA ? CrnaTagDal : TagDal;
    const existance = await dal.verifyTagExistance([
      { id: params.id, type: 'topic' },
    ]);
    if (existance) {
      let result = await dal.getTopicById(params.id);
      const tags = result.tag_search_index.split('-');
      let domain; 
      if(params.roleType !== CONSTANTS.CRNA){
         domain = await TagDal.getDomainByName(tags[0]);
         result.domain_title = domain.title;
         result.domain_id = domain.id;
      }
     
      const category = await TagDal.getCategoryById(result?.parent_id, params.roleType);
      
     
      result.category_title = category.title;
      result.category_id = category.tag_id;
      return result;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async updateTopicScenario(params, roleType) {
    const { categoryId } = params;
    const toCategory = await TagDal.getCategoryById(categoryId, roleType);

    if (!toCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    const fromCategory = await TagDal.getCategoryById(params.topic.parent_id, roleType);
    if (!fromCategory) {
      throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
    }

    await TagDal.updateById(toCategory.tag_id, [
      {
        column: 'total_no_of_questions',
        value:
          toCategory.total_no_of_questions + params.topic.total_no_of_questions,
      },
    ]);

    await TagDal.updateById(fromCategory.tag_id, [
      {
        column: 'total_no_of_questions',
        value:
          fromCategory.total_no_of_questions -
          params.topic.total_no_of_questions,
      },
    ]);

    return { toCategory, fromCategory };
  }

  static async updateTopicCrossScenario(params) {
    const { toCategory, fromCategory, topic } = params;
    const toDomain = await TagDal.getDomainById(toCategory.parent_id);
    if (!toDomain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    const fromDomain = await TagDal.getDomainById(fromCategory.parent_id);
    if (!fromDomain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
    await TagDal.updateById(toDomain.id, [
      {
        column: 'total_no_of_questions',
        value: toDomain.total_no_of_questions + topic.total_no_of_questions,
      },
    ]);
    await TagDal.updateById(fromDomain.id, [
      {
        column: 'total_no_of_questions',
        value: fromDomain.total_no_of_questions - topic.total_no_of_questions,
      },
    ]);
  }

  static async updateTopic(params) {
  const { id, name, status, categoryId, loggedUser, roleType, horizontal_pdf, vertical_pdf } = params;

  const dal = roleType === CONSTANTS.CRNA ? CrnaTagDal : TagDal;

  const existance = await dal.verifyTagExistance([
    { id: categoryId, type: 'category' },
    { id: id, type: 'topic' },
  ]);

  if (!existance) {
    throw new CustomError(ERROR_CODES.INVALID_DATA);
  }

  
  const topic = await dal.getTopicById(id);
  topic.record_id = topic.id;
  topic.id = id;
  params.topic = topic;

  const category = await TagDal.getCategoryById(categoryId, roleType);
  if (!category) {
    throw new CustomError(ERROR_CODES.CATEGORY_NOT_FOUND);
  }

  let domain;
  if (roleType !== CONSTANTS.CRNA) {
    domain = await TagDal.getDomainById(category.parent_id);
    if (!domain) {
      throw new CustomError(ERROR_CODES.DOMAIN_NOT_FOUND);
    }
  }

  let tagSearchIndex = topic.tag_search_index;
  if (categoryId !== topic.parent_id) {
    if (roleType !== CONSTANTS.CRNA) {
      tagSearchIndex = `${domain.title}-${category.title}-${name}`;
      const { toCategory, fromCategory } = await this.updateTopicScenario(params, roleType);
      if (fromCategory.parent_id !== toCategory.parent_id) {
        await this.updateTopicCrossScenario({ toCategory, fromCategory, topic });
      }
    }
    else{
      tagSearchIndex = `${category.title}-${name}`;
      await this.updateTopicScenario(params, roleType);
    }
  }

  const updates = [
    { column: 'title', value: name },
    { column: 'status', value: status },
    { column: 'updated_by', value: loggedUser.id },
  ];

  if (roleType === CONSTANTS.CRNA) {
    const existingContent = topic.content || {};
    const content = { ...existingContent };

    if (horizontal_pdf) {
  if (horizontal_pdf.buffer && horizontal_pdf.originalname) {
    // It's a file object
    const isHorizontalValid = await validateFile(horizontal_pdf.buffer, horizontal_pdf.originalname);
    if (!isHorizontalValid) throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);

    const horizontalKey = `crna/topic/${getCleanFileName({ file: horizontal_pdf, name, type: 'horizontal_url' })}`;
    const horizontalUrl = await uploadPdfToS3FromBuffer(horizontal_pdf.buffer, horizontalKey, horizontal_pdf.mimetype);
    content.horizontal_url = horizontalUrl;
  } else if (typeof horizontal_pdf === 'string') {
    // It's a URL
    content.horizontal_url = horizontal_pdf;
  }
}

if (vertical_pdf) {
  if (vertical_pdf.buffer && vertical_pdf.originalname) {
    // It's a file object
    const isVerticalValid = await validateFile(vertical_pdf.buffer, vertical_pdf.originalname);
    if (!isVerticalValid) throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);

    const verticalKey = `crna/topic/${getCleanFileName({ file: vertical_pdf, name, type: 'vertical_url' })}`;
    const verticalUrl = await uploadPdfToS3FromBuffer(vertical_pdf.buffer, verticalKey, vertical_pdf.mimetype);
    content.vertical_url = verticalUrl;
  } else if (typeof vertical_pdf === 'string') {
    // It's a URL
    content.vertical_url = vertical_pdf;
  }
}


    updates.push({ column: 'content', value: content });
  }

  if(roleType !== CONSTANTS.CRNA){
    await TagDal.updateById(id, updates);
  }
  else{
    await CrnaTagDal.updateById(id, updates);
  }

  

  await dal.updateTagRelById(topic.record_id, [
    { column: 'tag_search_index', value: tagSearchIndex },
    { column: 'parent_id', value: categoryId },
  ]);

  return true;
}


  static async listConsoleQuestions(params) {
    let result = null;
    const targetRole = getDefaultTargetRole(params.filters.targetRole);
    if(targetRole === CONSTANTS.ROLE_SRNA){
      const query = TagDal.generateListQuestionsQuery(params);
      result = await TagDal.fetchByQuery(query);
    }

    if(targetRole === CONSTANTS.ROLE_CRNA){
      const query = CrnaTagDal.generateListQuestionsQuery(params);
      result = await CrnaTagDal.fetchByQuery(query);
    }

    return result;
  }

  static async getQuestionsFilterDropdownData() {
    const params = {
      type: CONSTANTS.QUESTION,
    };
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const questionTypes = [CONSTANTS.MCQ];
    const creationTimeRange = await TagDal.getFirstAndLastEntry(params);
    const questions = []//await TagDal.getAllDropdownTitles(params);
    params.type = CONSTANTS.TOPIC;
    const topics = await TagDal.getAllDropdownTitles(params);
    return {
      consoleManagementType: CONSTANTS.QUESTION,
      questions,
      topics,
      status,
      creationTimeRange,
      questionTypes,
    };
  }


  static async getQuestionsFilterDropdownDataCrna() {
    const params = {
      type: CONSTANTS.QUESTION,
    };
    const status = [CONSTANTS.ACTIVE, CONSTANTS.INACIVE];
    const questionTypes = [CONSTANTS.MCQ];
    const creationTimeRange = await CrnaTagDal.getFirstAndLastEntry(params);
    const questions = []//await CrnaTagDal.getAllDropdownTitles(params);
    params.type = CONSTANTS.TOPIC;
    const topics = await CrnaTagDal.getAllDropdownTitles(params);
    return {
      consoleManagementType: CONSTANTS.QUESTION,
      questions,
      topics,
      status,
      creationTimeRange,
      questionTypes,
    };
  }

  

  static async getQuestionById(params) {
    const targetRole = getDefaultTargetRole(params.targetRole);
    const TargetTagDal = targetRole === CONSTANTS.ROLE_SRNA ? TagDal : CrnaTagDal;
    const TargetQuestionOptionDal = targetRole === CONSTANTS.ROLE_SRNA ? QuestionOptionDal : CrnaQuestionOptionDal;

    const existance = await TargetTagDal.verifyTagExistance([
      { id: params.id, type: 'question' },
    ]);
    if (existance) {
      const questionWithSearchIndex = await TargetTagDal.getTagAndTagTagRel(
        params.id,
      );
      const tagSearchIndex =
        questionWithSearchIndex.tag_search_index.split('-');
      const topicTitle = tagSearchIndex[targetRole === CONSTANTS.ROLE_SRNA ? 2 : 1];
      let topicSearchIndex = targetRole === CONSTANTS.ROLE_SRNA ? `${tagSearchIndex[0]}-${tagSearchIndex[1]}-${tagSearchIndex[2]}` : `${tagSearchIndex[0]} - ${tagSearchIndex[1]}`
      let topic = await TargetTagDal.getTopicByName(
        topicTitle?.trim(),
        topicSearchIndex?.trim()
      );
      if (!topic) {
        topicSearchIndex = targetRole === CONSTANTS.ROLE_SRNA ? `${tagSearchIndex[0]}-${tagSearchIndex[1]}-${tagSearchIndex[2]}` : `${tagSearchIndex[0]}-${tagSearchIndex[1]}`
        topic = await TargetTagDal.getTopicByName(
          topicTitle?.trim(),
          topicSearchIndex?.trim()
        );
      }
      const questionDetails = await TargetTagDal.getQuestionById(params.id, topic.id);
      console.log("questionDetails", questionDetails);
      if (questionDetails) {
        if (questionDetails.icon) {
          const res = questionDetails.icon?.split('_9e550abf5adb_');
          questionDetails.file_name = res[1];
        }
        const optionsResult = await TargetQuestionOptionDal.getOptions(params.id);
        const answerResult = await TargetQuestionOptionDal.getCorrectOptions(
          params.id,
        );
        questionDetails.options = optionsResult;
        questionDetails.answers = answerResult;
      } 
      return questionDetails;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async createQuestion(params, loggedUser, files) {
    params.correctOptions = JSON.parse(params.correctOptions)
    params.otherOptions = JSON.parse(params.otherOptions)

    const existance = await TagDal.verifyTagExistance([
      { id: params.topicId, type: 'topic' },
      { id: params.categoryId, type: 'category' },
    ]);
    if (existance) {
      await TagService.validateQuestionExistance(params);
      const lastLevel = await TagDal.getLastLevelByTopicId(params.topicId);
      const lessonId = await TagService.finalizeLevelAndLesson(
        lastLevel,
        params,
      );
      const question = await TagService.handleTag(params, lessonId, loggedUser, files);
      await TagService.handleAllOptions(params, question);
      await TagDal.updateQuestionCount(lessonId);
      await TagDal.updateLessonXP(lessonId);
      return question;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async finalizeLevelAndLesson(lastLevel, params) {
    let levelId;
    let lessonId;
    if (!lastLevel) {
      const obj =
        await TagService.createFirstLevelAndLesson(params);
        levelId = obj.levelId
        lessonId = obj.lessonId
        await TagService.createRevisedLesson(levelId);

    } else {
      levelId = lastLevel.id;
      const lessons = await TagDal.getLessonByLevelId(lastLevel.id);
      const newLessonCount = lessons?.length || 0;
      const _lessonId = lessons[0].tag_id;
      const userTagExistance = await UserTagDal.getByIndex('tag_id', _lessonId)
      if (!userTagExistance) { 
        if (newLessonCount === 3) {
          if (lessons[0].total_no_of_questions === 8) {
            const levelTitle = TagService.createLevelAndLessonTitle(
              'Level',
              lastLevel.title,
            );
            const obj = await TagService.createNextLevelAndLesson(
              levelTitle,
              params,
            );
            levelId = obj.levelId
            lessonId = obj.lessonId
            await TagService.createRevisedLesson(levelId);
          } else {
            lessonId = lessons[0].tag_id;
          }
        } else if (newLessonCount < 3 && lessons[0].total_no_of_questions < 8) {
          lessonId = lessons[0].tag_id;
        } else {
          const previousLesson = lessons[0];
          const lessonTitle = TagService.createLevelAndLessonTitle(
            'Lesson',
            previousLesson.title,
          );

          lessonId = await TagService.createNewLessonInExistingLevel(
            lessonTitle,
            levelId,
          );
        }  
      } 
      else {
        if (newLessonCount === 3) {
            const levelTitle = TagService.createLevelAndLessonTitle(
              'Level',
              lastLevel.title,
            );
            const obj = await TagService.createNextLevelAndLesson(
              levelTitle,
              params,
            );
            levelId = obj.levelId
            lessonId = obj.lessonId
            await TagService.createRevisedLesson(levelId);
          
        } else {
          const previousLesson = lessons[0];
          const lessonTitle = TagService.createLevelAndLessonTitle(
            'Lesson',
            previousLesson.title,
          );

          lessonId = await TagService.createNewLessonInExistingLevel(
            lessonTitle,
            levelId,
          );
        } 
      }
    }
    return lessonId;
  }

  static handleQuestionResponseSummary(question) {
    QuestionResponseSummaryDal.create({
      question_id: question.id,
      question_type: CONSTANTS.NEW,
      total_attempts: 0,
      correct_attempts: 0,
      incorrect_attempts: 0,
      hint_count: 0,
      time_spent: 0,
      report_count: 0,
    });
  }

  // static handleQuestionMetaData(question, params) {
  //   QuestionMetaDataDal.create({
  //     question_id: question.id,
  //     question_type: question.format,
  //     statement: question.title,
  //     xp_linked: 20,
  //     image_url: question.icon || null,
  //     status: CONSTANTS.ACTIVE,
  //     hint: params.hint,
  //     rational: params.rational,
  //     question_version: CONSTANTS.NEW,
  //     code: null,
  //   });
  // }

  static async handleTag(params, lessonId, loggedUser, files) {
    const questionCode = uuidv4()?.replace(/-/g, '_');
    
    const _tag = await TagDal.create({
      title: params.title,
      type: CONSTANTS.QUESTION,
      format: params.format,
      status: CONSTANTS.ACTIVE,
      icon: params?.icon,
      version: CONSTANTS.NEW,
      created_by: loggedUser.id,
      total_no_of_questions: 0,
      linked_xp: 20,
      images_url: {
        hintUrl: null,
        rationaleUrl: null,
      },
      hint: params.hint,
      rationale: params.rational,
      reference: params?.reference,
      code: questionCode
    });

    const medias = []
    for(const [mediaType, media] of Object.entries(files)){
      const file = Array.isArray(media) && media.length ? media[0] : media;
      const url = await uploadFileToS3(file, `${_tag.id}_${params?.targetRole}_${mediaType}_${file.originalname}`)
      logger.info(`Media ${mediaType} uploaded to S3, url is: ${url} for quetion id: ${_tag.id}`)
      medias.push({ mediaType, url })
    }
    await Promise.all(medias.map(({ mediaType, url }) => this.updateTagImageOrIcon({ tagId: _tag.id, type: mediaType, url, TargetTagDal: TagDal }) ))

    const tag_search_index =
      await this.createTagSearchIndexFromLessonId(lessonId);
    await TagDal.createTagTagRel({
      tag_id: _tag.id,
      parent_id: lessonId,
      tag_search_index: `${tag_search_index}-${questionCode}`,
      type: CONSTANTS.QUESTION,
    });
    return _tag;
  }

  static async createTagSearchIndexFromLessonId(lessonId) {
    const lesson = await TagDal.getTagAndTagTagRel(lessonId);
    const level = await TagDal.getTagAndTagTagRel(lesson.parent_id);
    const topic = await TagDal.getTagAndTagTagRel(level.parent_id);
    const category = await TagDal.getTagAndTagTagRel(topic.parent_id);
    const domain = await TagDal.getTagAndTagTagRel(category.parent_id);
    return `${domain.title}-${category.title}-${topic.title}-${level.title}-${lesson.title}`;
  }

  static async handleOptionResponseSummary(optionsData, question) {
    const optionSummaryPromises = optionsData.map((option) =>
      OptionResponseSummaryDal.create({
        question_id: question.id,
        question_type: CONSTANTS.NEW,
        option_id: option.id,
        option_selected_count: 0,
      }),
    );
    await Promise.all(optionSummaryPromises);
  }

  static async handleAllOptions(params, question) {
    const optionsData = await TagService.handleOptionsInsertion(
      params.correctOptions,
      params.otherOptions,
      question,
    );
    return optionsData;
  }

  static async handleCorrectOptionsInsertion(params, optionsData, question) {
    const correctOptionIds = params.correctOptions
      .map((answer) => {
        const option = optionsData.find((opt) => opt.option === answer);
        return option ? option.id : null;
      })
      .filter((id) => id !== null);
    const answerInsertPromises = correctOptionIds.map(async (optionId) => {
      QuestionAnswerDal.create({
        question_id: question.id,
        question_type: question.format,
        option_id: optionId,
      });
    });
    await Promise.all(answerInsertPromises);
  }

  static async handleOptionsInsertion(
    correctOptions,
    incorrectOptions,
    question,
  ) {
    const correctOptionInsertPromises = correctOptions.map((option) =>
      QuestionOptionDal.create({
        question_id: question.id,
        question_type: question.format,
        option,
        option_selected_count: 0,
        option_status: CONSTANTS?.CORRECT,
      }),
    );
    const incorrectOptionInsertPromises = incorrectOptions.map((option) =>
      QuestionOptionDal.create({
        question_id: question.id,
        question_type: question.format,
        option,
        option_selected_count: 0,
        option_status: CONSTANTS?.INCORRECT,
      }),
    );
    // Combine both correct and incorrect promises
    const optionInsertPromises = [
      ...correctOptionInsertPromises,
      ...incorrectOptionInsertPromises,
    ];
    const optionsData = await Promise.all(optionInsertPromises);
    return optionsData;
  }

  static async createNewLessonInExistingLevel(lessonTitle, levelId) {
    const newLesson = await TagService.createLesson(lessonTitle, levelId);
    return newLesson.id;
  }

  static async createLesson(lessonTitle, levelId) {
    const lessonTag = await TagDal.create({
      title: lessonTitle,
      //tag_search_index: lessonTitle,
      type: CONSTANTS.LESSON,
      // parent_id: levelId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      version: CONSTANTS.NEW,
      code: null,
      linked_xp: 0,
      format: null,
    });
    const searchIndex = await this.createTagSearchIndexFromLevelId(levelId)
    await TagDal.createTagTagRel({
      tag_id: lessonTag.id,
      parent_id: levelId,
      tag_search_index: `${searchIndex}-${lessonTitle}`,
      type: 'lesson',
    });
    return lessonTag;
  }

  static async createTagSearchIndexFromLevelId(levelId) {
    const level = await TagDal.getTagAndTagTagRel(levelId);
    const topic = await TagDal.getTagAndTagTagRel(level.parent_id);
    const category = await TagDal.getTagAndTagTagRel(topic.parent_id);
    const domain = await TagDal.getTagAndTagTagRel(category.parent_id);
    return `${domain.title}-${category.title}-${topic.title}-${level.title}`;
  }

  static async createNextLevelAndLesson(levelTitle, params) {
    const nextLevel = await TagService.createLevel(levelTitle, params);
    const nextLesson = await TagService.createLesson('Lesson 1', nextLevel.id);
    return { levelId: nextLevel.id, lessonId: nextLesson.id };
  }

  static async createTagSearchIndexFromTopicId(topicId) {
    const topic = await TagDal.getTagAndTagTagRel(topicId);
    const category = await TagDal.getTagAndTagTagRel(topic.parent_id);
    const domain = await TagDal.getTagAndTagTagRel(category.parent_id);
    return `${domain.title}-${category.title}-${topic.title}`;
  }

  static async createLevel(levelTitle, params) {
    const levelTag = await TagDal.create({
      title: levelTitle,
      // tag_search_index: levelTitle,
      type: CONSTANTS.LEVEL,
      // parent_id: params.topicId,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      version: null,
      code: null,
      linked_xp: null,
      format: null,
    });
    const searchIndex = await this.createTagSearchIndexFromTopicId(params.topicId)
    await TagDal.createTagTagRel({
      tag_id: levelTag.id,
      parent_id: params.topicId,
      tag_search_index: `${searchIndex}-${levelTitle}`,
      type: 'level',
    });
    return levelTag;
  }

  static async createRevisedLesson(levelId) {
    const lessonTag = await TagDal.create({
      title: CONSTANTS.REVISED_LESSON,
      type: CONSTANTS.LESSON,
      status: CONSTANTS.ACTIVE,
      total_no_of_questions: 0,
      icon: null,
      code: null,
      version: CONSTANTS.REVISED,
      linked_xp: 0,
      format: null,
    });
    const searchIndex = await this.createTagSearchIndexFromLevelId(levelId)
    await TagDal.createTagTagRel({
      tag_id: lessonTag.id,
      parent_id: levelId,
      tag_search_index: `${searchIndex}-${CONSTANTS.REVISED_LESSON}`,
      type: 'lesson',
    });
  }

  static async createFirstLevelAndLesson(params) {
    const newLevel = await TagService.createLevel('Level 1', params);
    const newLesson = await TagService.createLesson('Lesson 1', newLevel.id);
    return { levelId: newLevel.id, lessonId: newLesson.id };
  }

  static async validateQuestionExistance(params) {
    const existingQuestion = await TagDal.getQuestionByName(params.title);
    if (existingQuestion) {
      throw new CustomError(ERROR_CODES.QUESTION_ALREADY_EXISTS);
    }
  }

  static createLevelAndLessonTitle(type, previousTitle) {
    const previousNumber = parseInt(previousTitle.split(' ')[1], 10);
    const newNumber = previousNumber + 1;
    return `${type} ${newNumber}`;
  }

  static async uploadQuestionIcon(req) {
    if (!req.file) {
      throw new CustomError(ERROR_CODES.FILE_NOT_FOUND);
    }
    const isFilePassed = await validateFile(req.file.buffer, req.file.originalname)
      if (isFilePassed) {
        // const { name, type } = req.body;
        // const { originalname, mimetype: mime_type, buffer } = req.file;
        // const fileName = `${type}_${originalname}`;
        // await TempFileService.create({ title: name,file_name: fileName, mime_type, buffer, image_type: type })

        // return '';

        const fileName = `questionId_${req.body.targetRole}_${req.body.type}_${req.file.originalname}`;
        const url = await uploadFileToS3(req.file, fileName);
        return url;
      } else {
        throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);
      }
  }

  static async updateQuestionIcon(req) {
    if (!req.query.targetRole) {
      throw new CustomError(ERROR_CODES.INVALID_ROLE_CHOSEN);
    }
    const queryParams = Object.fromEntries(
      Object.entries(req.query).map(([key, value]) => [
        key,
        value === 'null' ? null : value,
      ]),
    );
    const { type, questionId, url, action, targetRole } = queryParams;
    logger.info(`API >> update Question Icon >> type: ${type}, questionId: ${questionId}, existing url: ${url}`);
    let updatedUrl = url ?? null;

    if (action === "delete") updatedUrl = null;
    if (url) {
      await deleteFromS3(url);
    }
    if (req.file) {
      const isFilePassed = await validateFile(req.file.buffer, req.file.originalname)
      if (isFilePassed) {
        const fileName = `${questionId}_${targetRole}_${type}_${req.file.originalname}`;
        logger.info(`API >> update Question Icon >> Uploading file to S3`);
        updatedUrl = await uploadFileToS3(req.file, fileName);
      } else {
        throw new CustomError(ERROR_CODES.INVALID_FILE_TYPE);
      }
    }
    if (type === 'icon') {
      await TagDal.updateById(questionId, [
        {
          column: type,
          value: updatedUrl,
        },
      ]);
    } else {
      await TagDal.updateJSONById(questionId, [
        {
          column: 'images_url',
          nested: type,
          value: updatedUrl,
        },
      ]);
    }
    return updatedUrl;
  }

  static async listFlaggedQuestions(params) {
    const query = TagDal.generateListFlaggedQuestionsQuery(params);
    const result = await TagDal.fetchByQuery(query);
    return result;
  }

  static async updateQuestion(params, loggedUser, files) {
    const existance = await TagDal.verifyTagExistance([
      {
        id: params.questionId,
        type: 'question',
      },

      {
        id: params.lessonId,
        type: 'lesson',
      },
    ]);
    const _exists = await TagDal.getByIndex('title', params.title);
    if (_exists)
      throw new CustomError(ERROR_CODES.RECORD_ALREADY_EXISTS_IN_REL);
    // if (params.updatedTopicId) {
    //   existance.push({
    //     id: params.updatedTopicId,
    //     type: 'topic',
    //   });
    // }

    let options = [];
    if (params?.deletedCorrectOptions) {
      options.push(...params?.deletedCorrectOptions);
    }
    if (params?.deletedOtherOptions) {
      options.push(...params?.deletedOtherOptions);
    }

    const obj = options.map((option) => {
      return { id: option, question_id: params.questionId };
    });

    const optionExist = await QuestionOptionDal.verifyOptionExistance(obj);
    if (existance && optionExist) {
      // await TagService.validateQuestionExistance(params);
      const tagUpdates = [];
      if (params?.updatedTopicId) {
        const topic = await TagDal.getByIndex('id', params.updatedTopicId);
        const topicSearchIndex = topic.tag_search_index.split('-');
        const question = await TagDal.getTagAndTagTagRel(params.questionId);
        const tagSearchIndex = question?.tag_search_index.split('-');
        const updatedTagSearchIndex = `${topicSearchIndex[0]}-${topicSearchIndex[1]}-${topic.title}-${tagSearchIndex[3]}-${tagSearchIndex[4]}-${tagSearchIndex[5]}`;
        await TagDal.updateTagRelById(question?.tag_tag_id, [
          {
            column: 'tag_search_index',
            value: updatedTagSearchIndex,
          },
        ]);
      }
      TagService.updateQuestionTag(params, loggedUser, tagUpdates);
      const medias = []
      for(const [mediaType, media] of Object.entries(files)){
        const file = Array.isArray(media) && media.length ? media[0] : media;
        const url = await uploadFileToS3(file, `${params.questionId}_${params?.targetRole}_${mediaType}_${file.originalname}`)
        logger.info(`Media ${mediaType} uploaded to S3, url is: ${url} for quetion id: ${params.questionId}`)
        medias.push({ mediaType, url })
      }
      await Promise.all(medias.map(({ mediaType, url }) => this.updateTagImageOrIcon({ tagId: params.questionId, type: mediaType, url, TargetTagDal: TagDal }) ))

      if (tagUpdates.length > 0) {
        await TagDal.updateById(params.questionId, tagUpdates);
        if (params?.tagTagId) {
          await TagDal.updateTagRelById(params?.tagTagId, [
            {
              column: 'tag_search_index',
              value: params?.tagSearchIndex,
            },
          ]);
        }
      }
      await TagService.updateOtherOptions(params);
      await TagService.updateCorrectOptions(params);
      await TagService.updateQuestionTopic(params);
      await TagService.deleteOtherOptions(params);
      await TagService.deleteCorrectOptions(params);
      if (params.flagged === 0) {
        await TagDal.resetReasonById(params.questionId);
      }
      return true;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }

  static async deleteCorrectOptions(params) {
    if (
      params.deletedCorrectOptions !== undefined &&
      params.deletedCorrectOptions !== null
    ) {
      const deletedCorrectOptions = params.deletedCorrectOptions.map((id) =>
        QuestionOptionDal.deleteById(id),
      );
      await Promise.all(deletedCorrectOptions);
    }
  }

  static async deleteOtherOptions(params) {
    if (
      params.deletedOtherOptions !== undefined &&
      params.deletedOtherOptions !== null
    ) {
      const deletedOtherOptions = params.deletedOtherOptions.map((id) =>
        QuestionOptionDal.deleteById(id),
      );
      await Promise.all(deletedOtherOptions);
    }
  }

  static async updateQuestionTopic(params) {
    if (params.updatedTopicId !== undefined && params.updatedTopicId !== null) {
      if (params.lessonId === undefined || params.lessonId === null) {
        throw new CustomError(ERROR_CODES.LESSON_ID_REQUIRED);
      }
      await TagDal.decreaseLessonXP(params.lessonId);
      await TagDal.decreaseQuestionCount(params.lessonId);
      const lastLevel = await TagDal.getLastLevelByTopicId(
        params.updatedTopicId,
      );
      const lessonId = await TagService.finalizeLevelAndLesson(lastLevel, {
        topicId: params.updatedTopicId,
      });

      await TagDal.updateTagTagRelByTagId(params.questionId, [
        {
          column: 'parent_id',
          value: lessonId,
        },
      ]);
      TagDal.updateQuestionCount(lessonId);
      TagDal.updateLessonXP(lessonId);
    }
  }

  static updateQuestionTag(params, loggedUser, tagUpdates) {
    if (params.hint !== undefined && params.hint !== null) {
      tagUpdates.push({
        column: 'hint',
        value: params.hint.replace(/'/g, "''"),
      });
    }
    tagUpdates.push({
      column: 'report_count',
      value: params.flagged,
    });
    if (params.rational !== undefined && params.rational !== null) {
      tagUpdates.push({
        column: 'rationale',
        value: params.rational.replace(/'/g, "''"),
      });
    }
    if (params.title !== undefined && params.title !== null) {
      tagUpdates.push({
        column: 'title',
        value: params.title.replace(/'/g, "''"),
      });
    }
    if (params.status !== undefined && params.status !== null) {
      tagUpdates.push({
        column: 'status',
        value: params.status,
      });
    }

    if (params.reference !== undefined && params.reference !== null) {
      tagUpdates.push({
        column: 'reference',
        value: params.reference.replace(/'/g, "''"),
      });
    }

    tagUpdates.push({
      column: 'updated_by',
      value: loggedUser.id,
    });
    return { tagUpdates };
  }

  static async updateCorrectOptions(params) {
    if (params.correctOptions !== undefined && params.correctOptions !== null) {
      const correctOptionsPromises = params.correctOptions.map((option) =>
        option.id !== null && option.id !== undefined
          ? QuestionOptionDal.updateById(option.id, [
            {
              column: 'option',
              value: option.title.replace(/'/g, "''"),
            },
            {
              column: 'option_status',
              value: CONSTANTS.CORRECT,
            },
          ])
          : QuestionOptionDal.create({
            question_id: params.questionId,
            option: option.title.replace(/'/g, "''"),
            question_type: params.format,
            option_selected_count: 0,
            option_status: CONSTANTS.CORRECT,
            option_selected_count: 0,
          }),
      );
      await Promise.all(correctOptionsPromises);
    }
  }

  static async updateOtherOptions(params) {
    if (params.otherOptions !== undefined && params.otherOptions !== null) {
      const otherOptionsPromises = params.otherOptions.map((option) =>
        option.id !== null && option.id !== undefined
          ? QuestionOptionDal.updateById(option.id, [
            { column: 'option', value: option.title.replace(/'/g, "''") },
            { column: 'option_status', value: CONSTANTS.INCORRECT },
          ])
          : QuestionOptionDal.create({
            question_id: params.questionId,
            option: option.title.replace(/'/g, "''"),
            question_type: params.format,
            option_selected_count: 0,
            option_status: CONSTANTS.INCORRECT,
          }),
      );

      await Promise.all(otherOptionsPromises);
    }
  }

  static async listMapscreenHierarchy(params) {
    const { userId, domainId } = params;

    if (domainId) {
      const domain = await TagDal.isTagOfType(domainId, CONSTANTS.DOMAIN)
      if (!domain) {
        throw new CustomError(ERROR_CODES.INVALID_DOMAIN_ID)
      }
    }

    logger.info('******** user id ********* ', userId)
    // fetch user data to check free trial access and update it.
    const user = await UserDal.getByIndex('id', userId)
    await checkAndExpireTrial(user)

    // Try to get hierarchy tree from cache first
    let hierarchyTree = await RedisCache.get(CONSTANTS.HIERARCHY_TREE, CONSTANTS.ROLE_SRNA);
    let parentChildMap, allTagsMap, reviewLessonKeys, revisedLessonKeys, lessonKeys, domains, levelsKeys;

    if (!hierarchyTree) {
      // Build new hierarchy tree
      const result = await this.buildHierarchyTree(userId, CONSTANTS.ROLE_SRNA);

      // Cache the hierarchy tree with a longer expiry
      await RedisCache.setWithExpiry(
        CONSTANTS.HIERARCHY_TREE,
        CONSTANTS.ROLE_SRNA,
        JSON.stringify(result),
        300 // 5 minutes cache
      );

      ({ parentChildMap, allTagsMap, reviewLessonKeys, revisedLessonKeys, lessonKeys, domains, levelsKeys } = result);
    } else {
      // Parse cached hierarchy tree
      const parsedTree = JSON.parse(hierarchyTree);
      ({ parentChildMap, allTagsMap, reviewLessonKeys, revisedLessonKeys, lessonKeys, domains , levelsKeys} = parsedTree);
    }

    logger.info('****** lessons keys list in db ******* ', JSON.stringify(lessonKeys))

    const [reviewLessons, revisedLessons, lessons, redoLevels] = await Promise.all([
      reviewLessonKeys.length ? RedisCache.mget(`${CONSTANTS.CACHE_REVIEW_LESSON}${userId}`, reviewLessonKeys) : [],
      revisedLessonKeys.length ? RedisCache.mget(`${CONSTANTS.CACHE_REVISED_LESSON}${userId}`, revisedLessonKeys) : [],
      lessonKeys.length ? RedisCache.mget(`${CONSTANTS.CACHE_LESSON}${userId}`, lessonKeys) : [],
      levelsKeys.length ? RedisCache.mget(`${CONSTANTS.CACHE_REDO_LEVEL}${userId}`, levelsKeys) : []
    ]);

    logger.info(`****** cache user lessons  ******* userId ${userId}`, JSON.stringify(lessons))

    const reviewLessonMap = Object.fromEntries(
      reviewLessonKeys.map((key, i) => [key, reviewLessons[i]])
        .filter(([_, value]) => value !== null && value !== undefined)
    );
    const revisedLessonMap = Object.fromEntries(
      revisedLessonKeys.map((key, i) => [key, revisedLessons[i]])
        .filter(([_, value]) => value !== null && value !== undefined)
    );
    const lessonMap = Object.fromEntries(
      lessonKeys.map((key, i) => [key, lessons[i]])
        .filter(([_, value]) => value !== null && value !== undefined)
    );

    const redoLevelMap = Object.fromEntries(
      levelsKeys.map((key, i) => [key, redoLevels[i]])
        .filter(([_, value]) => value !== null && value !== undefined))

    logger.info(` *********** LessonMap *********** => UserId ${userId}`, JSON.stringify(lessonMap))

    // Filter domains if domainId is provided
    if (domainId) {
      if (!allTagsMap[domainId]) throw new CustomError(ERROR_CODES.INVALID_DATA);
      domains = [allTagsMap[domainId]];
    }

    // Process hierarchy in parallel with timeout
    const hierarchy = await Promise.all(
      domains.map(domain =>
        this.calculateProgressRecursive(
          { ...domain },
          userId,
          allTagsMap,
          parentChildMap,
          reviewLessonMap,
          lessonMap,
          revisedLessonMap,
          redoLevelMap
        )
      )
    );

    return hierarchy;
  }

  static async buildHierarchyTree(userId, role) {
    let allTags = []
    const parentChildMap = {};  // parentId -> [children]
    const allTagsMap = {};      // tagId -> tag data
    const reviewLessonKeys = [];
    const revisedLessonKeys = [];
    const lessonKeys = [];
    const domains = []
    const categories = []
    const levelsKeys = []

    if (role === CONSTANTS.SRNA) {
      allTags = await TagDal.getAllTagsHierarchy(userId);
    } else if (role === CONSTANTS.CRNA) {
      allTags = await CrnaTagDal.getAllTagsHierarchy(userId)
    }

    for (const tag of allTags) {
      allTagsMap[tag.id] = tag;

      if (!parentChildMap[tag.parent_id]) {
        parentChildMap[tag.parent_id] = [];
      }
      parentChildMap[tag.parent_id].push(tag);

      if (tag.type === CONSTANTS.LEVEL && role === CONSTANTS.SRNA) {
        reviewLessonKeys.push(`${tag.id}`);
        levelsKeys.push(`${tag.id}`);
      }

      if (tag.type === CONSTANTS.LESSON) {
        if (tag.title === 'Revised Lesson') {
          revisedLessonKeys.push(`${tag.id}`);
        } else {
          lessonKeys.push(`${tag.id}`);
        }
      }

      if (tag.type === 'domain' && !tag.parent_id) {
        domains.push(tag)
      }

      if (tag.type === 'category') {
        categories.push(tag)
      }
    }

    return {
      parentChildMap, allTagsMap,
      reviewLessonKeys, revisedLessonKeys, lessonKeys, domains, categories,levelsKeys
    };

  }

  static async calculateProgressRecursive(
    tag,
    userId,
    tagMap,
    childrenMap,
    reviewLessonMap,
    lessonMap,
    revisedLessonMap,
    redoLevelMap,
    visitedTags = new Set()
  ) {
    if (visitedTags.has(tag.id)) return tag;
    visitedTags.add(tag.id);

    const cacheKey = `${tag.id}`;

    // Handle LEVEL tags (Review Lesson)
    if (tag.type === CONSTANTS.LEVEL) {
      let reviewLesson = undefined;
      if (reviewLessonMap[cacheKey]) {
        reviewLesson = JSON.parse(reviewLessonMap[cacheKey]);
      }

      tag[CONSTANTS.REVIEW_LESSON_COMPLETED] = reviewLesson?.progress === 100;
      tag[CONSTANTS.REVIEW_LESSON_PROGRESS] = reviewLesson?.progress || 0;
      tag[CONSTANTS.REDO_PROGRESS] = redoLevelMap[cacheKey]
        ? Math.ceil((JSON.parse(redoLevelMap[cacheKey]).progress || 0))
          : null;
    }

    // Handle LESSON tags (Standard or Revised)
    if (tag.type === CONSTANTS.LESSON) {
      let lesson
      let lessonStr = tag.title === 'Revised Lesson'
        ? revisedLessonMap[cacheKey]
        : lessonMap[cacheKey];

      if (lessonStr) {
        lesson = JSON.parse(lessonStr);
        tag[CONSTANTS.PROGRESS] = lesson?.progress || 0;
      } else {
        tag[CONSTANTS.PROGRESS] = 0;
      }


      tag[CONSTANTS.STATUS] =
        tag[CONSTANTS.PROGRESS] === 100
          ? CONSTANTS.COMPLETED
          : tag[CONSTANTS.PROGRESS] > 0
            ? CONSTANTS.INPROGRESS
            : CONSTANTS.START;

      return tag;
    }

    const children = (childrenMap[tag.id] || []);
    const childrenWithProgress = [];
    let tagProgressSum = 0;

    for (const child of children) {
      const updatedChild = await this.calculateProgressRecursive(
        { ...child },
        userId,
        tagMap,
        childrenMap,
        reviewLessonMap,
        lessonMap,
        revisedLessonMap,
        redoLevelMap,
        visitedTags
      );
      tagProgressSum += updatedChild[CONSTANTS.PROGRESS] || 0;
      childrenWithProgress.push(updatedChild);
    }

    const finalProgress = childrenWithProgress?.length
      ? Math.ceil(tagProgressSum / childrenWithProgress.length)
      : 0;

    tag[CONSTANTS.PROGRESS] = finalProgress;
    tag[CONSTANTS.STATUS] =
      finalProgress === 100
        ? CONSTANTS.COMPLETED
        : finalProgress > 0
          ? CONSTANTS.INPROGRESS
          : CONSTANTS.START;

    switch (tag.type) {
      case CONSTANTS.LEVEL:
        tag[CONSTANTS.LESSONS] = childrenWithProgress;
        break;
      case CONSTANTS.TOPIC:
        tag[CONSTANTS.LEVELS] = childrenWithProgress;
        break;
      case CONSTANTS.CATEGORY:
        tag[CONSTANTS.TOPICS] = childrenWithProgress;
        break;
      case CONSTANTS.DOMAIN:
        tag[CONSTANTS.CATEGORIES] = childrenWithProgress;
        break;
    }

    return tag;
  }

  static async crnaListMapscreenHierarchy(params) {
    const { userId, categoryId } = params;

    const result = await this.buildHierarchyTree(userId, CONSTANTS.ROLE_CRNA);
    const parentChildMap = result?.parentChildMap
    const allTagsMap = result?.allTagsMap
    const lessonKeys = result?.lessonKeys
    const categories = result?.categories

    const [lessons] = await Promise.all([
      await RedisCache.mget(`${CONSTANTS.CACHE_LESSON}${userId}`, lessonKeys),
    ]);

    const lessonMap = Object.fromEntries(
      lessonKeys.map((key, i) => [key, lessons[i]])
        .filter(([_, value]) => value !== null && value !== undefined)
    );

    const hierarchy = await Promise.all(
      categories.map(category =>
        this.crnaCalculateProgressRecursive(
          { ...category },
          userId,
          allTagsMap,
          parentChildMap,
          lessonMap
        )
      )
    );
    return hierarchy;

  }


  static async crnaCalculateProgressRecursive(
    tag,
    userId,
    allTagsMap,
    parentChildMap,
    lessonMap,
    visitedTags = new Set(),
    feedbackTopic = undefined
  ) {

    // console.log('****** feedback *******' + tag.type + ' ' + tag.title)
    // console.log(feedbackTopic)
    if (visitedTags.has(tag.id)) return tag;
    visitedTags.add(tag.id);

    const cacheKey = `${tag.id}`;
    const childrenWithProgress = [];

    // Handle LESSON tags (Standard or Revised)
    if (tag.type === CONSTANTS.LESSON) {
      let lesson = undefined
      let lessonStr = lessonMap[cacheKey];
      lesson = lessonStr ? JSON.parse(lessonStr) : undefined

      tag[CONSTANTS.PROGRESS] = lesson?.progress || 0;
    }
    else if (tag?.type === 'feedback-lesson') {
      // console.log('inside feedbacklesson')
      // console.log(feedbackTopic)

      tag[CONSTANTS.PROGRESS] = Math.floor(
        (tag.user_answer_count / tag.total_no_of_questions) * 100,
      )

      const daysLeft = getRemainingDays(
        feedbackTopic?.submission_date,
      )
      // console.log('days left')
      // console.log(daysLeft)
      if (daysLeft != null) {
        tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = daysLeft
      }
    } else {
      if (tag?.type === 'topic' && tag?.submission_date) {
        // console.log('inside topic')
        feedbackTopic = tag
        // console.log(feedbackTopic)

      } else if (tag?.type === 'topic' && !tag?.submission_date) {
        feedbackTopic = undefined
      }
      const children = (parentChildMap[tag.id] || [])
      let tagProgressSum = 0;
      let feedbackChilds = 0;

      for (const child of children) {
        /** Excluding feedbacl lesson and levels will not be included in the progress calculation */
        
        
        const updatedChild = await this.crnaCalculateProgressRecursive(
          { ...child },
          userId,
          allTagsMap,
          parentChildMap,
          lessonMap,
          visitedTags = new Set(),
          feedbackTopic
        );
        if(child.title.includes('Feedback Level')) {feedbackChilds++;}
        else { tagProgressSum += updatedChild[CONSTANTS.PROGRESS] || 0;}
        childrenWithProgress.push(updatedChild);
      }
      
      // ✅ Sort: Move all "Feedback Level" items to the end
      childrenWithProgress.sort((a, b) => {
        const isAFeedback = a.title.includes('Feedback Level') ? 1 : 0;
        const isBFeedback = b.title.includes('Feedback Level') ? 1 : 0;
        return isAFeedback - isBFeedback;
      });

      const finalProgress = childrenWithProgress?.length
        ? Math.floor(tagProgressSum / (childrenWithProgress.length - feedbackChilds))
        : 0;

      tag[CONSTANTS.PROGRESS] = finalProgress >= 0 ? finalProgress : 0;
    }

    tag[CONSTANTS.STATUS] = tag[CONSTANTS.PROGRESS] === 100
      ? CONSTANTS.COMPLETED
      : tag[CONSTANTS.PROGRESS] > 0
        ? CONSTANTS.INPROGRESS
        : CONSTANTS.START;

    switch (tag.type) {
      case CONSTANTS.LEVEL:
        tag[CONSTANTS.LESSONS] = childrenWithProgress;
        break;
      case CONSTANTS.TOPIC:
        tag[CONSTANTS.LEVELS] = childrenWithProgress;
        break;
      case CONSTANTS.CATEGORY:
        tag[CONSTANTS.TOPICS] = childrenWithProgress;
        break;
    }

    return tag;
  }

  // static async crnaListMapscreenHierarchy(params) {
  //   const { userId, categoryId } = params;
  //   // const { userId, topicId } = params;

  //   let data = [];
  //   let categories = [];
  //   // let topics = [];
  //   if (!categoryId) {
  //     // if (!topicId) {
  //     categories = await CrnaTagDal.getCategories();
  //     // topics = await CrnaTagDal.getTopics();
  //   } else {
  //     const response = await CrnaTagDal.verifyTagExistance([
  //       { id: categoryId, type: 'category' },
  //     ]);
  //     // const response = await CrnaTagDal.verifyTagExistance([
  //     //   { id: topicId, type: 'topic' },
  //     // ]);
  //     if (!response) {
  //       throw new CustomError(ERROR_CODES.INVALID_DATA);
  //     }
  //     categories = await CrnaTagDal.getCategoryByIdForMapscreen(categoryId);
  //     // topics = await CrnaTagDal.getTopicByIdForMapscreen(topicId);
  //   }
  //   if (categories.length > 0) {
  //     // if (topics.length > 0) {
  //     data = this.crnaMapScreenAndCalculation({
  //       categories,
  //       userId,
  //     });
  //     // data = this.crnaMapScreenAndCalculation({
  //     //   topics,
  //     //   userId,
  //     // });
  //   }
  //   return data;
  // }

  // static async crnaMapScreenAndCalculation(params) {
  //   const { categories, userId } = params;
  //   // const { topics, userId } = params;
  //   const finalResult = await Promise.all(
  //     categories.map(async (category) => {
  //       // topics.map(async (topic) => {
  //       const categoryData = await CrnaUserTagDal.getTagUserTag(
  //         category.id,
  //         userId,
  //       );
  //       // const topicData = await CrnaUserTagDal.getTagUserTag(topic.id, userId);
  //       const result = await this.crnaCalculateProgressRecursive(
  //         categoryData,
  //         userId,
  //       );
  //       // const result = await this.crnaCalculateProgressRecursive(
  //       //   topicData,
  //       //   userId,
  //       // );
  //       // result.sort_order = topic.sort_order;
  //       result[CONSTANTS.STATUS] =
  //         result?.progress === 0
  //           ? CONSTANTS.START
  //           : result?.progress > 0 && result?.progress < 100
  //             ? CONSTANTS.INPROGRESS
  //             : CONSTANTS.COMPLETED;
  //       return result;
  //     }),
  //   );
  //   return finalResult;
  // }

  // static async crnaCalculateProgressRecursive(
  //   tag,
  //   userId,
  //   visitedTags = new Set(),
  // ) {
  //   // Check if the tag has already been visited to prevent circular references
  //   if (visitedTags.has(tag.id)) {
  //     return tag; // Return the tag as-is without further processing
  //   }
  //   // Mark the tag as visited
  //   visitedTags.add(tag.id);
  //   if (tag?.type === CONSTANTS.LESSON) {
  //     let lesson;
  //     let cacheObj;
  //     lesson = await RedisCache.get(
  //       CONSTANTS.CACHE_LESSON,
  //       `${userId}:${tag.id}`,
  //     );
  //     const daysLeft = getRemainingDays(
  //       tag.submission_date,
  //     )
  //     if (daysLeft != null) {
  //       tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = daysLeft
  //     }

  //     // First check if we have evaluation form status for this lesson
  //     if (tag.aana_evaluation_form_status === CONSTANTS.AANA_STATUSES.SUCCESS) {       
  //       tag[CONSTANTS.PROGRESS] = 100;
  //       tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = null;
  //     } else if (tag.aana_evaluation_form_status === CONSTANTS.AANA_STATUSES.FAILED) {
  //       tag[CONSTANTS.PROGRESS] = 99;
  //     } else if (!lesson) {
  //       // If no evaluation status and no cached lesson, check if we have user_answer_count
  //       if (tag.user_answer_count && tag.total_no_of_questions) {
  //         tag[CONSTANTS.PROGRESS] = Math.min(
  //           100,
  //           Math.ceil(
  //             (tag.user_answer_count / tag.total_no_of_questions) * 100,
  //           ),
  //         );
  //       } else {
  //         tag[CONSTANTS.PROGRESS] = 0;
  //       }
  //     } else {
  //       cacheObj = JSON.parse(lesson);
  //       tag[CONSTANTS.PROGRESS] = cacheObj.progress;
  //     }
  //     tag[CONSTANTS.STATUS] =
  //       tag[CONSTANTS.PROGRESS] === 100
  //         ? CONSTANTS.COMPLETED
  //         : tag[CONSTANTS.PROGRESS] > 0
  //           ? CONSTANTS.INPROGRESS
  //           : CONSTANTS.START;
  //     delete tag.user_answer_count;
  //     delete tag.total_no_of_questions;

  //     return tag;
  //   } else {
  //     let tagProgressSum = 0;
  //     let finalProgress = 0;
  //     let childrenWithProgress = [];
  //     let submissionDaysLeft = null
  //     const children = await CrnaTagDal.getDirectDescendents(tag.id, userId);
  //     if (children !== null) {
  //       childrenWithProgress = await Promise.all(
  //         children.map((child) => {
  //           return this.crnaCalculateProgressRecursive(
  //             child,
  //             userId,
  //             visitedTags,
  //           );
  //         }),
  //       );
  //       if (childrenWithProgress && childrenWithProgress.length > 0) {
  //         childrenWithProgress.forEach((child) => {
  //           tagProgressSum += child[CONSTANTS.PROGRESS] || 0;
  //           const daysLeft = child[CONSTANTS.SUBMISSION_DAYS_LEFT];
  //           if (daysLeft !== null) {
  //             submissionDaysLeft = daysLeft;
  //           }
  //         });
  //         finalProgress = Math.ceil(
  //           tagProgressSum / childrenWithProgress.length,
  //         );
  //       }
  //     }
  //     let tagProgress = 0;
  //     if (tag.type === 'question') {
  //       tagProgress = 100;
  //     } else {
  //       if (tag.user_answer_count) {
  //         if (tag[CONSTANTS.AANA_EVALUATION_FORM_STATUS] === CONSTANTS.AANA_STATUSES.SUCCESS) {
  //           tagProgress = 100;
  //           submissionDaysLeft = null;
  //         } else if (tag[CONSTANTS.AANA_EVALUATION_FORM_STATUS] === CONSTANTS.AANA_STATUSES.FAILED) {
  //           tagProgress = 99;
  //         } else {
  //           tagProgress =
  //             (tag.user_answer_count / tag.total_no_of_questions) * 100;
  //         }
  //       }
  //     }
  //     // updated status and submission days of the topic on the basis of evaluation form status
  //     if (tag?.type === CONSTANTS.TOPIC) {
  //       const evaluationFormChild = childrenWithProgress.find(child =>
  //         child.lessons.some(lesson => lesson.type === CONSTANTS.FEEDBACK_LESSON)
  //       );
  //       if (evaluationFormChild) {
  //         const childStatus = evaluationFormChild[CONSTANTS.AANA_EVALUATION_FORM_STATUS];
  //         if (childStatus === CONSTANTS.AANA_STATUSES.SUCCESS) {
  //           submissionDaysLeft = null;
  //           tagProgress = finalProgress = 100;
  //           tag.aana_evaluation_form_status = 'success';
  //         } else if (childStatus === CONSTANTS.AANA_STATUSES.FAILED) {
  //           tagProgress = finalProgress = 99;
  //           tag.aana_evaluation_form_status = 'failed';
  //         }
  //       }
  //     }


  //     // const tagProgress = tag.type === 'question' ? 100 : tag.user_answer_count ?
  //     //   tag.type === 'feedback-lesson' ? tag.anna_feedback_status === 'success' ?
  //     //  (tag.user_answer_count / tag.total_no_of_questions * 100) : 0;
  //     tag[CONSTANTS.PROGRESS] =
  //       tag.type === CONSTANTS.FEEDBACK_LESSON ? tagProgress : finalProgress;
  //     tag[CONSTANTS.STATUS] =
  //       tag.type === CONSTANTS.FEEDBACK_LESSON
  //         ? tagProgress === 100
  //           ? CONSTANTS.COMPLETED
  //           : tagProgress > 0
  //             ? CONSTANTS.INPROGRESS
  //             : CONSTANTS.START
  //         : finalProgress === 100
  //           ? CONSTANTS.COMPLETED
  //           : finalProgress > 0
  //             ? CONSTANTS.INPROGRESS
  //             : CONSTANTS.START;
  //     tag[CONSTANTS.SUBMISSION_DAYS_LEFT] = submissionDaysLeft;
  //     // if(tag.type !== 'topic') {
  //     delete tag.user_answer_count;
  //     delete tag.total_no_of_questions;
  //     // }

  //     switch (tag?.type) {
  //       case CONSTANTS.LEVEL:
  //         tag[CONSTANTS.LESSONS] = childrenWithProgress;
  //         break;
  //       case CONSTANTS.TOPIC:
  //         tag[CONSTANTS.LEVELS] = childrenWithProgress;
  //         break;
  //       case CONSTANTS.CATEGORY:
  //         tag[CONSTANTS.TOPICS] = childrenWithProgress;
  //         break;
  //     }
  //     return tag;
  //   }
  // }

  static isTagQuestion(params, role = CONSTANTS.SRNA) {
    return role === CONSTANTS.CRNA
      ? CrnaTagDal.isTagOfType(params.id, 'question')
      : TagDal.isTagQuestion(params.id);
  }

  static async reportQuestion(params, role) {
    const { reason, user, id } = params;
    const userBacklogQuestion =
      await UserQuestionBacklogDal.findByQuestionIdAndUserId(id, user.id, role);
    if (userBacklogQuestion) {
      const updateFn =
        role === CONSTANTS.CRNA
          ? CrnaUserQuestionBacklogDal.updateById
          : UserQuestionBacklogDal.updateById;

      await updateFn(userBacklogQuestion.id, [
        { column: 'report_count', value: userBacklogQuestion.report_count + 1 },
      ]);
    }

    const tagFn =
      role === CONSTANTS.CRNA
        ? CrnaTagDal.addReasonAndIncrementReportCountById
        : TagDal.addReasonAndIncrementReportCountById;

    await tagFn(id, {
      user_id: user.id,
      username: user.display_name,
      reason,
    });

    return true;
  }

  static async listReviewQuestionsByLevel(params) {
    const { levelId, userId } = params;
    let isPremium = await checkMembership({ userId });
    if (!isPremium) {
      throw new CustomError(ERROR_CODES.MEMBERSHIP_ERROR);
    }
    const pong = await RedisCache.ping();
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, ==================================`,
    );
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    const level = await TagDal.getByIndex('id', levelId);
    if (!level || level?.type !== CONSTANTS.LEVEL) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
    const lessons = await TagDal.getAllLessonsByLevelId(levelId);
    for (let x of lessons) {
      let lesson = await RedisCache.get(
        CONSTANTS.CACHE_LESSON,
        `${userId}:${x.tag_id}`,
      );
      if (!lesson) throw new CustomError(ERROR_CODES.LEVEL_NOT_COMPLETED);
      lesson = JSON.parse(lesson);
      if (lesson.progress < 100)
        throw new CustomError(ERROR_CODES.LEVEL_NOT_COMPLETED);
    }
    const [revisedLesson] = await TagDal.getRevisedLessonByLevelId(levelId);
    let lesson = await RedisCache.get(
      CONSTANTS.CACHE_REVISED_LESSON,
      `${userId}:${revisedLesson.tag_id}`,
    );
    if (!lesson) throw new CustomError(ERROR_CODES.LEVEL_NOT_COMPLETED);
    lesson = JSON.parse(lesson);
    if (lesson.progress < 100)
      throw new CustomError(ERROR_CODES.LEVEL_NOT_COMPLETED);
    // check if this level is completed by the user with all lessons as completed in user_tag
    let reviewQuestions = await RedisCache.get(
      CONSTANTS.CACHE_REVIEW_LESSON,
      `${userId}:${levelId}`,
    );
    if (!reviewQuestions) {
      logger.info(
        `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, review level not found in cache`,
      );
      let result;
      let limit = 20;
      result = await this.getReviewQuestions({
        userId,
        limit,
      });
      let questions = [];
      logger.info(
        `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, fetched review questions length: ${result.length}`,
      );
      if (result.length === 0) {
        logger.info(
          `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, fetching review questions directly from backlog without filters`,
        );
        result = await this.getBacklogQuestions({
          userId,
          limit,
        });
        logger.info(
          `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, fetched review questions length: ${result.length}`,
        );
      }
      questions = await Promise.all(
        result.map(async (question) => {
          let isAttempted = false;
          let isAttemptedCorrect = false;
          let isStarred = false;
          let notes = [];

          const starredData = await UserStarredDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
          if (starredData) isStarred = true;

          const questionNotes = await UserNotesDal.getByUserIdAndTagId({
            user_id: userId,
            tag_id: question.question_id,
          });
          if (questionNotes) notes = questionNotes;

          return {
            questionId: question.question_id,
            questionTitle: question.question_title,
            reference: question.reference,
            questionType: question.question_type,
            statement: question.statement,
            icon: question.icon,
            hintUrl: question.hint_url,
            rationaleUrl: question.rationale_url,
            metadataStatus: question.metadata_status,
            hint: question.hint,
            rational: question.rational,
            options: question.options,
            questionImage: question.icon,
            questionVersion: question.question_version,
            isStarred,
            notes,
            isAttempted,
            isAttemptedCorrect,
          };
        }),
      );
      const returnObject = {
        totalQuestions: questions.length,
        answeredQuestions: 0,
        progress: 0,
        questions,
      };
      RedisCache.set(
        CONSTANTS.CACHE_REVIEW_LESSON,
        `${userId}:${levelId}`,
        returnObject,
      );
      logger.info(
        `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, review level saved in cache`,
      );
      const responseObject = {
        totalQuestions: returnObject.totalQuestions,
        answeredQuestions: returnObject.answeredQuestions,
        progress: returnObject.progress,
        correctlyAnsweredQuestions: returnObject.questions.filter(
          (obj) => obj.isAttemptedCorrect,
        ),
        incorrectlyAnsweredQuestions: returnObject.questions.filter(
          (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
        ),
        notAnsweredQuestions: returnObject.questions.filter(
          (obj) => !obj.isAttempted,
        ),
        lessonXp: returnObject.questions
          .filter((obj) => obj.isAttemptedCorrect)
          .reduce((sum, obj) => sum + obj.xp_achieved, 0),
      };
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning totalQuestions: ${responseObject.totalQuestions}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning answeredQuestions: ${responseObject.answeredQuestions}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning progress: ${responseObject.progress}`,
      );
      logger.info(
        `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning lessonXp: ${responseObject.lessonXp}`,
      );
      return responseObject;
    }
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, review level exists in cache`,
    );
    reviewQuestions = JSON.parse(reviewQuestions);
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, review level questions length in cache: ${reviewQuestions.questions.length}`,
    );
    reviewQuestions.questions = await this.refreshQuestionList(
      reviewQuestions.questions,
      userId,
    );
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, levelId: ${levelId}, review level refreshed`,
    );
    RedisCache.set(CONSTANTS.CACHE_REVIEW_LESSON, `${userId}:${levelId}`, {
      totalQuestions: reviewQuestions.questions.length,
      answeredQuestions: reviewQuestions.questions.filter(
        (obj) => obj.isAttemptedCorrect,
      ).length,
      progress:
        (reviewQuestions.questions.filter((obj) => obj.isAttemptedCorrect)
          .length /
          reviewQuestions.questions.length) *
        100,
      questions: reviewQuestions.questions,
    });
    logger.info(
      `API >> List Review Questions >> userId: ${userId}, lessonId: ${levelId}, cache questions updated in cache`,
    );
    const responseObject = {
      totalQuestions: reviewQuestions.totalQuestions,
      answeredQuestions: reviewQuestions.answeredQuestions,
      progress: reviewQuestions.progress,
      correctlyAnsweredQuestions: reviewQuestions.questions.filter(
        (obj) => obj.isAttemptedCorrect,
      ),
      incorrectlyAnsweredQuestions: reviewQuestions.questions.filter(
        (obj) => obj.isAttempted && !obj.isAttemptedCorrect,
      ),
      notAnsweredQuestions: reviewQuestions.questions.filter(
        (obj) => !obj.isAttempted,
      ),
      lessonXp: reviewQuestions.questions
        .filter((obj) => obj.isAttemptedCorrect)
        .reduce((sum, obj) => sum + obj.xp_achieved, 0),
    };
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning totalQuestions: ${responseObject.totalQuestions}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning answeredQuestions: ${responseObject.answeredQuestions}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning progress: ${responseObject.progress}`,
    );
    logger.info(
      `API >> List Rview Questions >> userId: ${userId}, lessonId: ${levelId}, returning lessonXp: ${responseObject.lessonXp}`,
    );

    return responseObject;
  }

  static async getReviewQuestions(params) {
    const { userId, limit } = params;
    const currentTime = Date.now();
    const userQuestionsBacklog =
      await UserQuestionBacklogDal.fetchUserQuestions({
        userId,
        currentTime,
        limit,
      });
    const questionRecords = userQuestionsBacklog;
    let questions = await Promise.all(
      questionRecords.map(async (question) => {
        const response = await TagDal.getQuestionByQuestionId(question);
        return response;
      }),
    );
    questions = questions.filter((subArray) => subArray.length > 0);
    const reviewQuestions = questions.flat().map((question) => ({
      ...question,
      question_version: CONSTANTS.REVISED,
    }));
    return reviewQuestions;
  }

  static async getBacklogQuestions(params) {
    const { userId, limit } = params;
    const userQuestionsBacklog =
      await UserQuestionBacklogDal.fetchUserQuestionsWithoutTimeFilter({
        userId,
        limit,
      });
    const questionRecords = userQuestionsBacklog;
    let questions = await Promise.all(
      questionRecords.map(async (question) => {
        const response = await TagDal.getQuestionByQuestionId(question);
        return response;
      }),
    );
    questions = questions.filter((subArray) => subArray.length > 0);
    const reviewQuestions = questions.flat().map((question) => ({
      ...question,
      question_version: CONSTANTS.REVISED,
    }));
    return reviewQuestions;
  }

  static async tutorial(params) {
    const { platform, userId } = params;
    let tutorialImages = await TagDal.getTutorialImages(platform, userId);
    const formattedObject = tutorialImages.reduce((acc, record) => {
      const { title, url } = record;
      if (!acc[title])
        acc[title] = { images: [], hasCompleted: record?.is_completed };
      acc[title].images.push(url);
      if (!acc[title].hasOwnProperty('hasCompleted'))
        acc[title].hasCompleted = record?.is_completed;
      return acc;
    }, {});
    return formattedObject;
  }

  static async saveTutorialProgress(params) {
    const { tutorial_tour_completed, userId, ...restParams } = params;
    if (tutorial_tour_completed) {
      UserDal.updateById(userId, [
        { column: 'tutorial_tour_completed', value: tutorial_tour_completed },
      ]);
    }
    return TagDal.saveTutorialProgress({ ...restParams, user_id: userId });
  }

  static async getEvaluationQuestions(params) { }

  static async buildSingleTagHierarchyTree(params) {

    let allTags = []
    const parentChildMap = {};  // parentId -> [children]
    const allTagsMap = {};      // tagId -> tag data
    const reviewLessonKeys = [];
    const revisedLessonKeys = [];
    const lessonKeys = [];
    const domains = []
    const categories = []

    allTags = await CrnaTagDal.getTagHierarchy(params)

    for (const tag of allTags) {
      allTagsMap[tag.id] = tag;

      if (!parentChildMap[tag.parent_id]) {
        parentChildMap[tag.parent_id] = [];
      }
      parentChildMap[tag.parent_id].push(tag);

      if (tag.type === CONSTANTS.LESSON) {
        if (tag.title === 'Revised Lesson') {
          revisedLessonKeys.push(`${tag.id}`);
        } else {
          lessonKeys.push(`${tag.id}`);
        }
      }

      if (tag.type === 'domain' && !tag.parent_id) {
        domains.push(tag)
      }

      if (tag.type === 'category') {
        categories.push(tag)
      }

    }

    return { parentChildMap, allTagsMap, reviewLessonKeys, revisedLessonKeys, lessonKeys, domains, categories }
  }

  static async updateTagImageOrIcon(params){
    const { tagId, type, url, TargetTagDal } = params;
 
    if (type === 'icon') {
      await TargetTagDal.updateById(tagId, [
        {
          column: type,
          value: url,
        },
      ]);
    } else {
      await TargetTagDal.updateJSONById(tagId, [
        {
          column: 'images_url',
          nested: type,
          value: url,
        }
      ]);
    }
  }

  static async #doDeleteQuestionImageOrIconAction(params){
    const { questionId, type, targetRole } = params;
    const TargetTagDal = targetRole === CONSTANTS.SRNA ? TagDal : CrnaTagDal;
    const tag = await TargetTagDal.getByIndex('id', questionId)
    if(!tag) throw new CustomError(errorMessages.RECORD_NOT_FOUND)

    if(tag.type != CONSTANTS.QUESTION) throw new CustomError(errorMessages.WRONG_QUESTION_ID);
    logger.info(`Deleting icon for ${targetRole} for type: ${type} and questionId: ${questionId}`)
    await this.updateTagImageOrIcon({ tagId: questionId, type, url: null, TargetTagDal })
    logger.info(`${type} deleted from DB`)
    return tag
  }

  static async deleteQuestionIcon(params) {
    const { targetRole, type } = params;
    let question = {};
    question = await this.#doDeleteQuestionImageOrIconAction(params)
   
    /** Getting url to delete from S3 */
    let url = ''
    if(type === CONSTANTS.IMAGES_TYPE.ICON) url = question[type]
    else url = question['images_url'][type]
    logger.info(`Deleting url:${url} from S3`)

    /** Deleting from S3 */
    if(url) await deleteFromS3(url);
    return true;
  }

  static async getRedoLesson(params) {
    const { levelId, userId, roleId } = params;
    const pong = await RedisCache.ping();
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, ===========================================`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }

    const { title: userRole } = await getUserRole(roleId);
    let response = null;
    response = await TagDal.verifyTagExistance([
        { id: levelId, type: CONSTANTS.LEVEL },
    ]);

    if (!response) {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }

    let cacheQuestions = await RedisCache.get(
      CONSTANTS.CACHE_REDO_LEVEL,
      `${userId}:${levelId}`,
    );
    let questions = [];
    let parsedObj;

    if (cacheQuestions) {
      parsedObj = JSON.parse(cacheQuestions);
      // If progress is 100%, reset all questions' progress and answers
      if (
        parsedObj.progress !== undefined &&
        Number(parsedObj.progress) >= 100
      ) {
        logger.info(
          `API >> Redo Lesson >> userId: ${userId}, levelId: ${levelId}, progress 100%, resetting progress for redo`,
        );
        // Reset all questions
        const resetQuestions = parsedObj.questions.map(q => ({
          ...q,
          isAttempted: false,
          isAttemptedCorrect: false,
          xp_achieved: 0,
        }));
        const resetObj = {
          totalQuestions: resetQuestions.length,
          answeredQuestions: 0,
          progress: 0,
          questions: resetQuestions,
        };
        await RedisCache.set(CONSTANTS.CACHE_REDO_LEVEL, `${userId}:${levelId}`, resetObj);
        questions = resetQuestions;
      } else {
        questions = parsedObj.questions;
      }
    }

    if (!cacheQuestions) {
      logger.info(
        `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, cache questions not found in cache`,
      );
      let newQuestions = [];
      newQuestions = await TagDal.listQuestionsByLevel(levelId);

      logger.info(
        `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, fetched new questions length: ${newQuestions.length}`,
      );
      const processedNewQuestions = await this.processQuestionList(
        newQuestions,
        userId,
        userRole,
      );

      questions = [...processedNewQuestions];
      logger.info(
        `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, finalised questions length: ${questions.length}`,
      );

      RedisCache.set(CONSTANTS.CACHE_REDO_LEVEL, `${userId}:${levelId}`, {
        totalQuestions: questions.length,
        answeredQuestions: questions.filter((obj) => obj.isAttemptedCorrect).length,
        progress: (questions.filter((obj) => obj.isAttemptedCorrect).length / questions.length) * 100,
        questions,
      });
      logger.info(
        `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, cache questions saved in cache`,
      );
    }

    const shuffledQuestions = shuffleAndReturnList(questions);
    const responseObject = {
      totalQuestions: questions.length,
      answeredQuestions: questions.filter((obj) => obj.isAttemptedCorrect).length,
      progress: (questions.filter((obj) => obj.isAttemptedCorrect).length / questions.length) * 100,
      correctlyAnsweredQuestions: shuffledQuestions.filter((obj) => obj.isAttemptedCorrect),
      incorrectlyAnsweredQuestions: shuffledQuestions.filter((obj) => obj.isAttempted && !obj.isAttemptedCorrect),
      notAnsweredQuestions: shuffledQuestions.filter((obj) => !obj.isAttempted),
      lessonXp: shuffledQuestions
        .filter((obj) => obj.isAttemptedCorrect)
        .reduce((sum, obj) => sum + obj.xp_achieved, 0),
    };

    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning totalQuestions: ${responseObject.totalQuestions}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning answeredQuestions: ${responseObject.answeredQuestions}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning correctlyAnsweredQuestions: ${responseObject.correctlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning incorrectlyAnsweredQuestions: ${responseObject.incorrectlyAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning notAnsweredQuestions: ${responseObject.notAnsweredQuestions.length}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning progress: ${responseObject.progress}`,
    );
    logger.info(
      `API >> Create Redo Lesson >> userId: ${userId}, levelId: ${levelId}, returning lessonXp: ${responseObject.lessonXp}`,
    );

    return responseObject;
  }

  static async duplicateQuestion(params) {
    const { id, user } = params;
    /** Going to insert into srna table as duplicatingFor srna so source for these will be crna tables */
    const sourceQuestion = await CrnaTagDal.getQuestionWithOptionsByIndex('id', id);
    if (!sourceQuestion) throw new CustomError(ERROR_CODES.INVALID_DATA);

    /** Since will insert question into srna tables so checking if there a question with same title already exists or not */
    const questionExistsWithSameTitle = await TagDal.getQuestionByName(sourceQuestion.title)
    if(questionExistsWithSameTitle) throw new CustomError(ERROR_CODES.QUESTION_ALREADY_EXISTS)

    // Destructure and remove unwanted fields
    const {
      id: _,
      created_at,
      updated_at,
      options,
      content,
      ce_credits,
      ...questionData
    } = sourceQuestion;

    // Prepare new question data
    questionData.created_by = user.id;

    // Refreshing icon/images
    questionData.icon = null
    questionData.images_url = {
      hintUrl: null,
      rationaleUrl: null,
    }

    // Insert new question
    const newQuestion = await TagDal.create(questionData);

    // Insert options for the new question
    const optionsData = []
    if (options && Array.isArray(options)) {
      for (const option of options) {
        // Destructure and remove unwanted fields from question options
        const {
          id: _,
          created_at,
          updated_at,
          ...sourceOption
        } = option;
        sourceOption.question_id = newQuestion.id;
        optionsData.push(sourceOption)
      }
    }
    await QuestionOptionDal.bulkInsert(optionsData);
    return newQuestion;
  }
  
  static async getQuestions(params){
    const { limit, page, search } = params;
    const recordsFetchLimit = Number(limit)
    const pagination = { limit: recordsFetchLimit, skip: (Number(page) - 1) * recordsFetchLimit };
    const filter = { type: 'question' }
    const sortBy = { column: 'created_at' }
    const [questions, countResult] = await Promise.all([
      TagDal.getByFilter({ filter, pagination, search, columns:['id', 'title'], sortBy }),
      TagDal.getByFilter({ filter, search, columns:['COUNT(id)'] })
    ])
// console.log(countResult)
    const totalRecords = countResult.length ? (countResult.pop()?.count ?? 0) : 0
    return { questions, totalRecords }
  }

  static async updateDuplicateQuestion(params, loggedUser, files) {
    const existance = await TagDal.verifyTagExistance([
      {
        id: params.questionId,
        type: 'question',
      }
    ]);
    const _exists = await TagDal.getByIndex('title', params.title);
    if (_exists)throw new CustomError(ERROR_CODES.RECORD_ALREADY_EXISTS_IN_REL);

    /** Updating Question Hierarchy */
    const lastLevel = await TagDal.getLastLevelByTopicId(params.topicId);
    const lessonId = await TagService.finalizeLevelAndLesson(
      lastLevel,
      params,
    );
    await TagDal.updateQuestionCount(lessonId);
    await TagDal.updateLessonXP(lessonId);

    /** Updating Question data, that is user's/admin's intent */
    let options = [];
    if (params?.deletedCorrectOptions) {
      options.push(...params?.deletedCorrectOptions);
    }
    if (params?.deletedOtherOptions) {
      options.push(...params?.deletedOtherOptions);
    }

    const obj = options.map((option) => {
      return { id: option, question_id: params.questionId };
    });

    const optionExist = await QuestionOptionDal.verifyOptionExistance(obj);
    if (existance && optionExist) {
      
      const tagUpdates = [];
      /** Adding Search Index for Question */
      const tag_search_index =await this.createTagSearchIndexFromLessonId(lessonId);
      await TagDal.createTagTagRel({
        tag_id: params.questionId,
        parent_id: lessonId,
        tag_search_index: `${tag_search_index}-${existance?.code}`,
        type: CONSTANTS.QUESTION,
      });

      TagService.updateQuestionTag(params, loggedUser, tagUpdates);
      const medias = []
      for(const [mediaType, media] of Object.entries(files)){
        const file = Array.isArray(media) && media.length ? media[0] : media;
        const url = await uploadFileToS3(file, `${params.questionId}_${params?.targetRole}_${mediaType}_${file.originalname}`)
        logger.info(`Media ${mediaType} uploaded to S3, url is: ${url} for quetion id: ${params.questionId}`)
        medias.push({ mediaType, url })
      }
      await Promise.all(medias.map(({ mediaType, url }) => this.updateTagImageOrIcon({ tagId: params.questionId, type: mediaType, url, TargetTagDal: TagDal }) ))

      if (tagUpdates.length > 0) {
        await TagDal.updateById(params.questionId, tagUpdates);
        if (params?.tagTagId) {
          await TagDal.updateTagRelById(params?.tagTagId, [
            {
              column: 'tag_search_index',
              value: params?.tagSearchIndex,
            },
          ]);
        }
      }
      await TagService.updateOtherOptions(params);
      await TagService.updateCorrectOptions(params);
      await TagService.updateQuestionTopic(params);
      await TagService.deleteOtherOptions(params);
      await TagService.deleteCorrectOptions(params);
      if (params.flagged === 0) {
        await TagDal.resetReasonById(params.questionId);
      }
      return true;
    } else {
      throw new CustomError(ERROR_CODES.INVALID_DATA);
    }
  }
}

module.exports = { TagService };
