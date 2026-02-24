
const path = require('path');
const { CONSTANTS } = require('../src/constant/constant');
const { seedQuestionData } = require('./questionData');
const { TagDal } = require('../src/dal/tag');
const { uploadSvgToS3 } = require('../src/utils/s3BucketConfig');
const { readJSONFile } = require('../src/utils/common');

const domainsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/domain_category_topic v5.json',
);
const questionsFilePath = path.join(
  __dirname,
  '../',
  'src/data/text/combined_output_with_hints_and_questions v5v6.json',
);

const prepareLookupTopics = (params) => {
    const { lookupObject } = params;
    let lookupTopics = {};
    Object.entries(lookupObject).forEach(([key, value]) => {
        if(value?.domain.length > 0 && value?.category.length > 0) {
      //if (key.split('.').length >= 1) {
            const domainTitle = value.domain;
            const categoryTitle = value.category;
            const topicTitle = value?.topic || categoryTitle;
            lookupTopics[key] = {
            id: key,
            domain: domainTitle,
            category: categoryTitle,
            topic: topicTitle,
            };
        } 
    });
    return lookupTopics;
};

const prepareQuestions = (params) => {
    const { rawQuestions, lookupTopics } = params;
    let questions = [];
    rawQuestions.forEach((question) => {
      if (question.topic_ids.length > 0) {
        let topicId
        question.topic_ids.some(topicid => {
          index = question.assigned_topics.findIndex(topic => {
              return topic.includes(topicid);
          });
          
          if (index !== -1) {
              topicId = topicid; // store the first matching topicId
              return true; // break out of the loop
          }
          return false; // continue looping
        });

        const value = question.assigned_topics[index];
        let _topicId = value.split(' ')[0];
        if (_topicId !== topicId) {
            _topicId = _topicId.slice(0, -1);
            topicId = _topicId;
            question.topic_ids[0] = topicId;
        }
        let topicData = lookupTopics[topicId];
        if (topicData) {
            let questionsTemp = question?.questions
            const mcqQuestion = questionsTemp.filter(question => question?.type === 'mcq')
            // update question and add question, correct_answer and wrong_answers in it
            question['question'] = mcqQuestion[0]?.question
            question['correct_answers'] = mcqQuestion[0]?.correct_answers
            question['wrong_answers'] = mcqQuestion[0]?.wrong_answers
          questions.push(question);
        }
      }
    });
    return questions;
};

const prepareTagQuestionCounts = (params) => {
    const { questions, lookupTopics } = params;
    const questionCounts = {
      domain: {},
      category: {},
      topic: {},
      level: {},
      lesson: {},
    };
  
    questions.forEach((question) => {
      const topicId = question.topic_ids[0];
      const topicData = lookupTopics[topicId]; 
  
      if (!questionCounts.topic[topicId]) {
        questionCounts.topic[topicId] = 0;
      }
      questionCounts.topic[topicId] += 1;
  
      if (!questionCounts.domain[topicData.domain]) {
        questionCounts.domain[topicData.domain] = 0;
      }
      questionCounts.domain[topicData.domain] += 1;
  
      if (!questionCounts.category[topicData.category]) {
        questionCounts.category[topicData.category] = 0;
      }
      questionCounts.category[topicData.category] += 1;
    });
    return questionCounts;
};

const prepareStrucutredQuestions = (params) => {
    const { questions, lookupTopics } = params;
    let structuredQuestions = {};
    questions.forEach((question) => {
      let topicId = question.topic_ids[0];
      if (!structuredQuestions[topicId]) {
        structuredQuestions[topicId] = {
          domain: lookupTopics[topicId].domain,
          category: lookupTopics[topicId].category,
          topic: lookupTopics[topicId]?.topic || lookupTopics[topicId].category,
          questions: [question],
        };
      } else {
        structuredQuestions[topicId].questions.push(question);
      }
    });
    return structuredQuestions;
};

const calculateLessonsAndLevels = (params) => {
    const { questionCount } = params;
    const lessonCount = Math.ceil(questionCount / 8);
    const levelCount = Math.ceil(lessonCount / 3);
    return { lessonCount, levelCount };
};

const saveIcon = async (params) => {
    const { iconSearchIndex, client, title } = params;
    const url = await uploadSvgToS3({ title: iconSearchIndex });
    const query = `INSERT INTO "icons" ("tag_search_index", "url") VALUES ('${iconSearchIndex}', '${url}') RETURNING *;`;
    await client.query(query);
};

const checkIcon = async (params) => {
    const { iconSearchIndex, client } = params;
    const query = `SELECT * FROM "icons" WHERE tag_search_index = '${iconSearchIndex}'`;
    const response = await client.query(query);
    return response.rows[0];
};

const insertTags = async (params) => {
    let {
      client,
      domainIds,
      categoryIds,
      topicIds,
      levelIds,
      value,
      key,
      questionCounts,
      createdAt,
      levelIndex,
    } = params;
    let domainId;
    if (!domainIds[value.domain]) {
      const existingDomain = await TagDal.fetchByTypeAndPath({
        client,
        tag_search_index: value.domain.replace(/-/g, ' '),
        type: 'domain',
      });
      if (!existingDomain) {
        const iconSearchIndex = `${value.domain.replace(/\s+/g, '').toLowerCase()}.svg`;
        let url = undefined
        const result = await checkIcon({ client, iconSearchIndex });
        if(result !== undefined) {
          url = result?.url
        }
        if (!url) {
          url = await saveIcon({ client, iconSearchIndex});
        } 

        domainId = await TagDal.insertDomain({
          client,
          title: value.domain.replace(/-/g, ' '),
          icon: url,
          type: 'domain',
          questionCount: questionCounts.domain[value.domain],
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          linkedXp: 0
        });
        domainIds[value.domain.replace(/-/g, ' ')] = domainId;
        await TagDal.insertTagTagRel({
            tagId: domainId,
            parentId: null,
            tagSearchIndex: value.domain.replace(/-/g, ' '),
            tagSearchIndexId: domainId,
            client,
            type: 'domain'
        })
      } else {
        domainIds[value.domain.replace(/-/g, ' ')] = existingDomain.id;
      }
    }
    domainId = domainIds[value.domain.replace(/-/g, ' ')];
    let categoryId;
    if (!categoryIds[value.category]) {
      const existingCategory = await TagDal.fetchByTypeAndPath({
        client,
        // title: value.category,
        tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}`,
        type: 'category',
      });
      if (!existingCategory) {
        let iconSearchIndex =
          `${value.domain}${value.category}`.replace(/\s+/g, '').toLowerCase() +
          '.svg';
        if (iconSearchIndex.includes('/')) {
          iconSearchIndex = iconSearchIndex.replace('/', ':');
        }
        let url = undefined
        const result = await checkIcon({ client, iconSearchIndex });
        if(result !== undefined) {
          url = result?.url
        }
        if (!url) {
          url = await saveIcon({ client, iconSearchIndex});
        }
        categoryId = await TagDal.insertCategoryOrTopic({
          client,
          title: value.category.replace(/-/g, ' '),
          // tag_search_index: `${value.domain}-${value.category}`,
          icon: url,
          type: 'category',
          //parentId: domainId,
          questionCount: questionCounts.category[value.category],
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          linkedXp: 0
        });
        await TagDal.insertTagTagRel({
            tagId: categoryId,
            parentId: domainId,
            tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}`,
            tagSearchIndexId: `${domainId}-${categoryId}`,
            client,
            type: 'category'
        })
        categoryIds[value.category.replace(/-/g, ' ')] = categoryId;
      } else {
        categoryIds[value.category.replace(/-/g, ' ')] = existingCategory.id;
      }
    }
    categoryId = categoryIds[value.category.replace(/-/g, ' ')];
    let topicId;
    if (!topicIds[key]) {
      const existingTopic = await TagDal.fetchByTypeAndPath({
        client,
        // title: value.topic,
        tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}`,
        type: 'topic',
      });
      if (!existingTopic) {
        const iconSearchIndex = `topic.svg`;
        let url = undefined
        const result = await checkIcon({ client, iconSearchIndex });
        if(result !== undefined) {
           url  = result?.url
        }
        if (!url) {
          url = await saveIcon({ client, iconSearchIndex });
        }
        topicId = await TagDal.insertCategoryOrTopic({
          client,
          title: value.topic.replace(/-/g, ' '),
        //   tag_search_index: `${value.domain}-${value.category}-${value.topic}`,
          icon: url,
          type: 'topic',
          //parentId: categoryId,
          questionCount: questionCounts.topic[key],
          status: 'active',
          createdAt,
          updatedAt: createdAt,
          linkedXp: 0
        });
        await TagDal.insertTagTagRel({
            tagId: topicId,
            parentId: categoryId,
            tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}`,
            tagSearchIndexId: `${domainId}-${categoryId}-${topicId}`,
            client,
            type: 'topic'
        })
        topicIds[key] = topicId;
      } else {
        topicIds[key] = existingTopic.id;
      }
    }
    topicId = topicIds[key];
    let levelId;
    const levelTitle = `Level ${levelIndex}`;
    const existingLevel = await TagDal.fetchByTypeAndPath({
      client,
      // title: levelTitle,
      tag_search_index: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}-${levelTitle}`,
      type: 'level',
    });
    if (!existingLevel) {
      levelId = await TagDal.insertLevel({
        client,
        title: levelTitle,
        //tag_search_index: `${value.domain}-${value.category}-${value.topic}-${levelTitle}`,
        type: 'level',
        //parentId: topicId,
        questionCount: 0,
        status: 'active',
        createdAt,
        updatedAt: createdAt,
        linkedXp: 0
      });
      params.levelCount++
      await TagDal.insertTagTagRel({
        tagId: levelId,
        parentId: topicId,
        tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}-${levelTitle}`,
        tagSearchIndexId: `${domainId}-${categoryId}-${topicId}-${levelId}`,
        client,
        type: 'level'
    })
      levelIds[`${key}-level${levelIndex}`] = levelId;
    } else {
      levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
      params.levelXp = 0
      params.levelId = existingLevel.id
    }
    return {
      domainId,
      categoryId,
      topicId,
      levelId,
      levelTitle,
      value,
    };
};

const saveQuestion = async (params) => {
  let { client, question, lessonId, topicId, createdAt } = params;
  const existingQuestion = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${params.lessonTitle}-${question.question_id}`,
    type: 'question',
  });
  if (!existingQuestion) {
    // need to update this based on new schema, insert new columns and keep old ones
    const questionId = await TagDal.insertQuestion({
      client,
      title: question.question.replace(/-/g, ' '),
      // tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${params.lessonTitle}-${question.question_id}`,
      type: 'question',
      // parentId: lessonId,
      questionCount: 0,
      status: 'active',
      format: 'M.C.Q',
      version: 'new',
      // questionTopicId: topicId,
      code: question.question_id,
      createdAt,
      updatedAt: createdAt,
      linked_xp:20,
      hint: question.hints[0],
      rationale: question.correct_answer_explanation
    });
    await TagDal.insertTagTagRel({
      tagId: questionId,
      parentId: params.lessonId, 
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${params.lessonTitle}-${question.question_id.replace(/-/g, ' ')}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${params.lessonId}-${questionId}`,
      client:params.client,
      type: 'question'
    })
    question.id = questionId;
    question.format = 'M.C.Q'; // need to udate it as format will change
    await seedQuestionData({
      client,
      createdAt,
      question,
    });
    params.lessonXp += 20;
    params.lessonQuestionCount++;
    params.levelQuestionCount++;
  } else {
    params.lessonXp += 0;
  }
};

const processQuestions = async (params) => {
  params.lessonIds[
    `${params.key}-level${params.levelIndex}-lesson${params.lessonIndex}`
  ] = params.lessonId;
  const questionChunkSize = Math.min(8, params.questions.length);
  const chunk = params.questions.splice(0, questionChunkSize);
  for (let questionIndex = 0; questionIndex < chunk.length; questionIndex++) {
    params.question = chunk[questionIndex];
    await saveQuestion(params);
  }
  params.levelXp += params.lessonXp
  params.questionCount = params.lessonQuestionCount;
  
  await TagDal.updateTagQuestionCount({
    client: params.client,
    questionCount: params.lessonQuestionCount,
    tagId: params.lessonId,
  });
   await TagDal.updateXP(params.client, params.lessonId, params.lessonXp);
   // await TagDal.updateDirectChildren(params.client, params.lessonId, params.lessonQuestionCount)
   params.value.questions = params.questions;
  return params; 
};

const processLessons = async (params) => {
  const lessonTitle = `Lesson ${params.lessonIndex}`;
  let lessonXp = 0;
  let lessonQuestionCount = 0;
  let lessonId;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client: params.client,
    tag_search_index: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${lessonTitle}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    lessonId = await TagDal.insertLesson({
      client: params.client,
      title: lessonTitle,
      //tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${lessonTitle}`,
      type: 'lesson',
      //parentId: params.levelId,
      questionCount: lessonQuestionCount,
      status: 'active',
      version: 'new',
      createdAt: params.createdAt,
      updatedAt: params.createdAt,
    });
    await TagDal.insertTagTagRel({
      tagId: lessonId,
      parentId: params.levelId, 
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${lessonTitle}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${lessonId}`,
      client:params.client,
      type: 'lesson'
    })
    params.lessonId = lessonId;
    params.lessonCountForDes++
  } else {
    params.lessonId = existingLesson.id;
    lessonQuestionCount = existingLesson.total_no_of_questions;
  }
  params.questions = params.value.questions;
  params.lessonId = lessonId;
  params.lessonQuestionCount = lessonQuestionCount;
  params.lessonXp = lessonXp;
  params.lessonTitle = lessonTitle;
  params = await processQuestions(params);
  return params;
};
const insertRevisedLesson = async (params) => {
  const { client, levelId, createdAt } = params;
  const existingLesson = await TagDal.fetchByTypeAndPath({
    client,
    tag_search_index: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
    type: 'lesson',
  });
  if (!existingLesson) {
    lessonId = await TagDal.insertLesson({
      client,
      title: CONSTANTS.REVISED_LESSON,
      //tag_search_index: `${params.value.domain}-${params.value.category}-${params.value.topic}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
      type: 'lesson',
      //parentId: levelId,
      questionCount: 0,
      status: 'active',
      version: 'revised',
      createdAt,
      updatedAt: createdAt,
    });
    await TagDal.insertTagTagRel({
      tagId: lessonId,
      parentId: levelId, 
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${CONSTANTS.REVISED_LESSON}`,
      // tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${lessonId}`,
      client:params.client,
      type: 'lesson'
    })
    params.lessonId = lessonId;
    params.lessonCountForDes++
  }
};

const processHierarchy = async (params) => {
  try {
      params.levelCount = 0;
      let { topicId, levelId, levelTitle, value, domainId, categoryId } = await insertTags(params);
    
      let levelQuestionCount = 0;
      params.lessonCountForDes = 0;
      params.domainId = domainId;
      params.categoryId = categoryId;
      params.topicId = topicId;
      params.levelId = levelId;
      params.levelQuestionCount = levelQuestionCount;
      params.levelTitle = levelTitle;
      params.value = value;
      for (
        let lessonIndex = 1; lessonIndex <= Math.min(params.lessonCount - (params.levelIndex - 1) * 3, 3); lessonIndex++
      ) {
        params.lessonIndex = lessonIndex;
        params = await processLessons(params);
      }
      await insertRevisedLesson(params);
      await TagDal.updateTagQuestionCount({
        client: params.client,
        tagId: levelId,
        questionCount: params.levelQuestionCount,
      });
      // update level xp
      await TagDal.updateXP(params.client, params.levelId, params.levelXp);
      //update level direct_children (lessons)
      // await TagDal.updateDirectChildren(params.client, params.levelId, params.lessonCountForDes)

    } catch (error) {
      console.log('error inside process hierarchy')
      console.log(error)
    }
  };

const processTags = async (params) => {
    let [key, value] = params.question;
    params.key = key;
    params.value = value;
    const questionCount = value.questions.length;
    const { levelCount, lessonCount } = calculateLessonsAndLevels({
        questionCount,
    });
    params.lessonCount = lessonCount;
    for (let levelIndex = 1; levelIndex <= levelCount; levelIndex++) {
        params.levelIndex = levelIndex;
        await processHierarchy(params);
        params.topicXp += params.levelXp;
        params.levelXp = 0;
    }
     //update topic, category, domain xp
     await TagDal.updateXP(params.client, params.topicId, params.topicXp);
     await TagDal.updateXP(params.client, params.categoryId, params.topicXp);
     await TagDal.updateXP(params.client, params.domainId, params.topicXp);

      //update direct_children ()
      // await TagDal.updateDirectChildren(params.client, params.topicId, levelCount) // need to change this as it will give error as its not idempotent
      // await TagDal.updateDirectChildren(params.client, params.categoryId, levelCount > 0 ? 1 : 0)
     //reset xp
     params.topicXp = 0

};

const domainCategoriesCountHash = (lookupTopic) => {
  let domainHash = {}
  Object.keys(lookupTopic).forEach(key => {
    if(domainHash[lookupTopic[key].domain] === undefined) {
      domainHash[lookupTopic[key].domain] = {}
    } else {
      //check category inside domain
      if(domainHash[lookupTopic[key]["domain"]][lookupTopic[key].category] === undefined) {
        domainHash[lookupTopic[key]["domain"]][lookupTopic[key].category] = lookupTopic[key].category
      }
    }
  })
  return domainHash
}

// const seedDomainDirectChildren = async (domainHash, client) => {
//   const domains = Object.keys(domainHash)
//   return Promise.all(
//     domains.map(async (domain) => {
//       {
//         const categoriesCount = Object.keys(domainHash[domain]).length
//           const domainRes = await TagDal.fetchByTypeAndPath({
//             client: client,
//             tag_search_index: `${domain}`,
//             type: 'domain',
//           });
//           if(domainRes?.direct_children === 0) {
//             await TagDal.updateDirectChildren(client, domainRes.id, categoriesCount)
//           }
//       }
//     })
//   )
// }


const seedTag = async (params) => {
    try {
        const { client, createdAt } = params;
        const lookupObject = readJSONFile(domainsFilePath);

        if (!lookupObject) {
        throw new Error(
            `Unable to read domains JSON file at '${domainsFilePath}'`,
        );
        }

        const rawQuestions = readJSONFile(questionsFilePath);
        if (!rawQuestions) {
            throw new Error(
                `Unable to read questions JSON file at '${questionsFilePath}'`,
            );
        }
        const lookupTopics = prepareLookupTopics({ lookupObject });
        let domainCategoryHash = domainCategoriesCountHash(lookupTopics)

        let questions = prepareQuestions({ rawQuestions, lookupTopics });
        const questionCounts = prepareTagQuestionCounts({
          questions,
          lookupTopics,
        });

        let structuredQuestions = prepareStrucutredQuestions({
            questions,
            lookupTopics,
        });

        const structuredQuestionsArray = Object.entries(structuredQuestions);
        let domainIds = {};
        let categoryIds = {};
        let topicIds = {};
        let levelIds = {};
        let lessonIds = {};
        let domainXp = 0;
        let categoryXp = 0;
        let topicXp = 0;
        let levelXp = 0;

        const param = {
            client,
            createdAt,
            domainIds,
            categoryIds,
            topicIds,
            levelIds,
            lessonIds,
            questionCounts,
            domainXp,
            categoryXp,
            topicXp,
            levelXp
        };

        for (let i = 0; i < structuredQuestionsArray.length; i++) {
            param.question = structuredQuestionsArray[i];
            await processTags(param);
        }

        // update domain direct children
        // await seedDomainDirectChildren(domainCategoryHash, client)

    } catch (error) {
        console.log('error inside line 149')
        console.log({ error });
    }
}

module.exports = { seedTag };

