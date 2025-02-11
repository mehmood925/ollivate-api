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
  'src/data/text/ollivate json with images v1.json',
);

const prepareLookupTopics = (params) => {
  const { lookupObject } = params;
  let lookupTopics = {};
  Object.entries(lookupObject).forEach(([key, value]) => {
    if (value?.domain.length > 0 && value?.category.length > 0) {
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
      let topicId = question.topic_ids[0];
      let topicData = lookupTopics[topicId];
      if (topicData) questions.push(question);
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
    //  console.log({ existingDomain });
    if (!existingDomain) {
      // const iconSearchIndex = `${value.domain.replace(/\s+/g, '').toLowerCase()}.svg`;
      // let url = undefined;
      // const result = await checkIcon({ client, iconSearchIndex });
      // if (result !== undefined) {
      //   url = result?.url;
      // }
      // if (!url) {
      //   url = await saveIcon({ client, iconSearchIndex });
      // }
      // domainId = await TagDal.insertDomain({
      //   client,
      //   title: value.domain.replace(/-/g, ' '),
      //   icon: url,
      //   type: 'domain',
      //   questionCount: questionCounts.domain[value.domain],
      //   status: 'active',
      //   createdAt,
      //   updatedAt: createdAt,
      //   linkedXp: 0,
      // });
      //domainIds[value.domain.replace(/-/g, ' ')] = domainId;
      // await TagDal.insertTagTagRel({
      //   tagId: domainId,
      //   parentId: null,
      //   tagSearchIndex: value.domain.replace(/-/g, ' '),
      //   tagSearchIndexId: domainId,
      //   client,
      //   type: 'domain',
      // });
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
    //  console.log({ existingCategory });

    if (!existingCategory) {
      // let iconSearchIndex =
      //   `${value.domain}${value.category}`.replace(/\s+/g, '').toLowerCase() +
      //   '.svg';
      // if (iconSearchIndex.includes('/')) {
      //   iconSearchIndex = iconSearchIndex.replace('/', ':');
      // }
      // let url = undefined;
      // const result = await checkIcon({ client, iconSearchIndex });
      // if (result !== undefined) {
      //   url = result?.url;
      // }
      // if (!url) {
      //   url = await saveIcon({ client, iconSearchIndex });
      // }
      // categoryId = await TagDal.insertCategoryOrTopic({
      //   client,
      //   title: value.category.replace(/-/g, ' '),
      //   // tag_search_index: `${value.domain}-${value.category}`,
      //   icon: url,
      //   type: 'category',
      //   //parentId: domainId,
      //   questionCount: questionCounts.category[value.category],
      //   status: 'active',
      //   createdAt,
      //   updatedAt: createdAt,
      //   linkedXp: 0,
      // });
      // await TagDal.insertTagTagRel({
      //   tagId: categoryId,
      //   parentId: domainId,
      //   tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}`,
      //   tagSearchIndexId: `${domainId}-${categoryId}`,
      //   client,
      //   type: 'category',
      // });
      // categoryIds[value.category.replace(/-/g, ' ')] = categoryId;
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
    // console.log({ existingTopic });
    if (!existingTopic) {
      // const iconSearchIndex = `topic.svg`;
      // let url = undefined;
      // const result = await checkIcon({ client, iconSearchIndex });
      // if (result !== undefined) {
      //   url = result?.url;
      // }
      // if (!url) {
      //   url = await saveIcon({ client, iconSearchIndex });
      // }
      // // topicId = await TagDal.insertCategoryOrTopic({
      // //   client,
      // //   title: value.topic.replace(/-/g, ' '),
      // //   //   tag_search_index: `${value.domain}-${value.category}-${value.topic}`,
      // //   icon: url,
      // //   type: 'topic',
      // //   //parentId: categoryId,
      // //   questionCount: questionCounts.topic[key],
      // //   status: 'active',
      // //   createdAt,
      // //   updatedAt: createdAt,
      // //   linkedXp: 0,
      // // });
      // // await TagDal.insertTagTagRel({
      // //   tagId: topicId,
      // //   parentId: categoryId,
      // //   tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}`,
      // //   tagSearchIndexId: `${domainId}-${categoryId}-${topicId}`,
      // //   client,
      // //   type: 'topic',
      // // });
      // topicIds[key] = topicId;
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
  //  console.log({ existingLevel });
  if (!existingLevel) {
    console.log('+======++=======+++=========, processing level ', levelTitle);
    levelId = await TagDal.insertLevel({
      client,
      title: levelTitle,
      type: 'level',
      questionCount: 0,
      status: 'active',
      createdAt,
      updatedAt: createdAt,
      linkedXp: 0,
    });
    params.levelCount++;
    //  console.log({ levelId });
    await TagDal.insertTagTagRel({
      tagId: levelId,
      parentId: topicId,
      tagSearchIndex: `${value.domain.replace(/-/g, ' ')}-${value.category.replace(/-/g, ' ')}-${value.topic.replace(/-/g, ' ')}-${levelTitle}`,
      client,
      type: 'level',
    });
    levelIds[`${key}-level${levelIndex}`] = levelId;
    // console.log({ levelIds });
  } else {
    levelIds[`${key}-level${levelIndex}`] = existingLevel.id;
    params.levelXp = 0;
    params.levelId = existingLevel.id;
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
  // console.log({ existingQuestion });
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
      linked_xp: 20,
      images: question.images.length > 0 ? question.images[0] : '',
    });
    console.log({ questionId });
    //  console.log({ questionId });
    await TagDal.insertTagTagRel({
      tagId: questionId,
      parentId: params.lessonId,
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${params.lessonTitle}-${question.question_id.replace(/-/g, ' ')}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${params.lessonId}-${questionId}`,
      client: params.client,
      type: 'question',
    });
    question.id = questionId;
    question.format = 'M.C.Q'; // need to udate it as format will change
    await seedQuestionData({
      client,
      createdAt,
      question,
    });
    params.lessonXp += 20;
    params.lessonQuestionCount += 1;
    params.levelQuestionCount += 1;
  } else {
    params.lessonXp += 0;
  }
};

const processQuestions = async (params) => {
  params.lessonIds[
    `${params.key}-level${params.levelIndex}-lesson${params.lessonIndex}`
  ] = params.lessonId;
  const questionChunkSize = Math.min(8, params.questions.length);
  console.log({ questionChunkSize });

  // console.log('==+==++==+==+= processing questions');
  const chunk = params.questions.splice(0, questionChunkSize);
  console.log({ chunk });
  for (let questionIndex = 0; questionIndex < chunk.length; questionIndex++) {
    console.log(
      '+======++=======+++=========, processing questions ',
      questionIndex,
    );
    params.question = chunk[questionIndex];
    await saveQuestion(params);
  }
  params.levelXp += params.lessonXp;
  params.questionCount = params.lessonQuestionCount;
  console.log('updating the question count of lesson');

  await TagDal.updateTagQuestionCount({
    client: params.client,
    questionCount: params.lessonQuestionCount,
    tagId: params.lessonId,
  });
  console.log('updating the xp of lesson');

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
  // console.log({ existingLesson });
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
    console.log({ insertedlessonId: lessonId });
    await TagDal.insertTagTagRel({
      tagId: lessonId,
      parentId: params.levelId,
      tagSearchIndex: `${params.value.domain.replace(/-/g, ' ')}-${params.value.category.replace(/-/g, ' ')}-${params.value.topic.replace(/-/g, ' ')}-${params.levelTitle}-${lessonTitle}`,
      tagSearchIndexId: `${params.domainId}-${params.categoryId}-${params.topicId}-${params.levelId}-${lessonId}`,
      client: params.client,
      type: 'lesson',
    });
    params.lessonId = lessonId;
    params.lessonCountForDes++;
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
      client: params.client,
      type: 'lesson',
    });
    params.lessonId = lessonId;
    params.lessonCountForDes++;
  }
};

const processHierarchy = async (params) => {
  try {
    params.levelCount = 0;
    let { topicId, levelId, levelTitle, value, domainId, categoryId } =
      await insertTags(params);
    let levelQuestionCount = 0;
    params.lessonCountForDes = 0;
    params.domainId = domainId;
    params.categoryId = categoryId;
    params.topicId = topicId;
    params.levelId = levelId;
    params.levelQuestionCount = levelQuestionCount;
    params.levelTitle = levelTitle;
    params.value = value;
    for (let lessonIndex = 1; lessonIndex <= 3; lessonIndex++) {
      console.log(
        '+======++=======+++=========, processing lesson ',
        lessonIndex,
      );
      params.lessonIndex = lessonIndex;
      params = await processLessons(params);
    }
    await insertRevisedLesson(params);
    console.log('updating the question count of level');
    await TagDal.updateTagQuestionCount({
      client: params.client,
      tagId: levelId,
      questionCount: params.levelQuestionCount,
    });
    // update level xp
    console.log('updating the xp of level');
    await TagDal.updateXP(params.client, params.levelId, params.levelXp);
    //update level direct_children (lessons)
    // await TagDal.updateDirectChildren(params.client, params.levelId, params.lessonCountForDes)
  } catch (error) {
    console.log('error inside process hierarchy');
    console.log(error);
  }
};

const processTags = async (params, newLevelIndex, topicId, topicHash) => {
  let [key, value] = params.question;
  params.key = key;
  params.value = value;
  const questionCount = value.questions.length;

  const { levelCount, lessonCount } = calculateLessonsAndLevels({
    questionCount,
  });
  console.log({ questionCount });
  console.log({ levelCount, lessonCount });
  params.lessonCount = lessonCount;
  params.levelIndex = newLevelIndex;
  const newXp = questionCount * 20;
  // console.log({ domainquestionCounts: params.questionCounts.domain });
  // console.log({ categoryquestionCounts: params.questionCounts.category });
  // console.log({ topicquestionCounts: params.questionCounts.topic });
  // console.log({ domainxp: params.domainXp });
  // console.log({ categoryXp: params.categoryXp });
  // console.log({ topicXp: params.topicXp });
  // console.log({ levelXp: params.levelXp });
  // console.log({ key: params.key });
  // console.log({ value: params.value });

  await processHierarchy(params);
  params.topicXp += params.levelXp;
  params.levelXp = 0;

  const topicData = await TagDal.getParentId({ id: topicId });
  const category = await TagDal.getParentId({ id: topicData.parent_id });
  const categoryId = topicData.parent_id;
  const domainId = category.parent_id;

  //update topic, category, domain xp
  console.log('updating the xp of topic, cat and dom');
  await TagDal.updateXP(params.client, topicId, newXp);
  await TagDal.updateXP(params.client, categoryId, newXp);
  await TagDal.updateXP(params.client, domainId, newXp);

  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: topicId,
    questionCount: questionCount,
  });
  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: categoryId,
    questionCount: questionCount,
  });
  await TagDal.incrementTotalQuestions({
    client: params.client,
    tagId: domainId,
    questionCount: questionCount,
  });

  params.topicXp = 0;
};

const domainCategoriesCountHash = (lookupTopic) => {
  let domainHash = {};
  Object.keys(lookupTopic).forEach((key) => {
    if (domainHash[lookupTopic[key].domain] === undefined) {
      domainHash[lookupTopic[key].domain] = {};
    } else {
      //check category inside domain
      if (
        domainHash[lookupTopic[key]['domain']][lookupTopic[key].category] ===
        undefined
      ) {
        domainHash[lookupTopic[key]['domain']][lookupTopic[key].category] =
          lookupTopic[key].category;
      }
    }
  });
  return domainHash;
};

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
const removeDuplicates = (arr) => {
  const uniqueObjects = new Map();

  arr.forEach((obj) => {
    if (!uniqueObjects.has(obj.question_id)) {
      uniqueObjects.set(obj.question_id, obj);
    }
  });

  return Array.from(uniqueObjects.values());
};

const seedTagv2 = async (params) => {
  try {
    const { client, createdAt } = params;
    const lookupObject = readJSONFile(domainsFilePath);

    if (!lookupObject) {
      throw new Error(
        `Unable to read domains JSON file at '${domainsFilePath}'`,
      );
    }

    let rawQuestions = readJSONFile(questionsFilePath);
    rawQuestions = removeDuplicates(rawQuestions);
    if (!rawQuestions) {
      throw new Error(
        `Unable to read questions JSON file at '${questionsFilePath}'`,
      );
    }
    const lookupTopics = prepareLookupTopics({ lookupObject });
    console.log({ length: rawQuestions.length });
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
    console.log({ structuredQuestions });
    console.log({ structuredQuestionsArray });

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
      levelXp,
    };

    const topicHash = rawQuestions[0].topic_ids[0];
    const lookupTopic = lookupObject[topicHash];
    let topicName = lookupTopic.topic;
    if (!topicName) topicName = lookupTopic.category;

    const tagTopic = await TagDal.getTopicByName(topicName);
    if (!tagTopic) throw new Error(`Topic Could Not Be Found'`);

    const lastLevel = await TagDal.getLastLevelByTopicId(tagTopic.id);
    const newLevelIndex = lastLevel.title.split(' ')[1] * 1 + 1;

    for (let i = 0; i < structuredQuestionsArray.length; i++) {
      param.question = structuredQuestionsArray[i];
      await processTags(param, newLevelIndex, tagTopic.id, topicHash);
    }
  } catch (error) {
    console.log('error inside line 149');
    console.log({ error });
  }
};

module.exports = { seedTagv2 };
