const { CONSTANTS } = require('../src/constant/constant');
const { logger } = require('../src/utils/logger');

async function fetchSRNACurruptedLevelsAndLessons(params) {
  const { client } = params;
  const query = `
  select ttr.id, ttr.tag_id, ttr.parent_id, t.title, ttr.tag_search_index, ttr.type from tag_tag_rel ttr inner join tag t on (t.id = ttr.tag_id)
	where ttr.type in ( 'lesson', 'level') 
	and (ttr.tag_search_index is null
	or 
	ttr.tag_search_index = 'null'
	or 
	ttr.tag_search_index = ''
	or 
	ttr.tag_search_index = t.title)
  order by ttr.id desc
  `;
  const response = await client.query(query);
  return response.rows;
}

async function createSRNATagSearchIndexFromLevelId(params) {
  const { client, levelId } = params;
  const level = await getSRNATagAndTagTagRel({ client, id: levelId });
  const topic = await getSRNATagAndTagTagRel({ client, id: level.parent_id });
  const category = await getSRNATagAndTagTagRel({
    client,
    id: topic.parent_id,
  });
  const domain = await getSRNATagAndTagTagRel({
    client,
    id: category.parent_id,
  });
  return `${domain.title}-${category.title}-${topic.title}-${level.title}`;
}

async function createSRNATagSearchIndexFromTopicId(params) {
  const { client, topicId } = params;
  const topic = await getSRNATagAndTagTagRel({ client, id: topicId });
  const category = await getSRNATagAndTagTagRel({
    client,
    id: topic.parent_id,
  });
  const domain = await getSRNATagAndTagTagRel({
    client,
    id: category.parent_id,
  });
  return `${domain.title}-${category.title}-${topic.title}`;
}

async function getSRNATagAndTagTagRel(params) {
  const { client, id } = params;
  const query = `SELECT t.*, ttr.tag_search_index, ttr.parent_id, ttr.id as tag_tag_id  FROM "tag" t 
  INNER JOIN tag_tag_rel ttr on (t.id = ttr.tag_id) 
  WHERE t.id = $1`;
  const result = await client.query(query, [id]);
  if (result.rows.length === 0) return null;
  return result.rows[0];
}

async function updateSRNAById(client, id, array) {
  let columns = '';
  array.forEach((element) => {
    if (typeof element.value !== 'string')
      columns += `"${element.column}" = ${element.value},`;
    else columns += `"${element.column}" = '${element.value}'`;
  });
  const query = `UPDATE "tag_tag_rel" SET ${columns} WHERE id = ${id}`;
  const result = await client.query(query);
  return result;
}

/////////////////////////////////////////////////////////

async function fetchCRNACurruptedLevelsAndLessons(params) {
  const { client } = params;
  const query = `
  select ttr.id, ttr.tag_id, ttr.parent_id, t.title, ttr.tag_search_index, ttr.type from crna_tag_tag_rel ttr inner join crna_tag t on (t.id = ttr.tag_id)
	where ttr.type in ( 'lesson', 'level') 
	and (ttr.tag_search_index is null
	or 
	ttr.tag_search_index = 'null'
	or 
	ttr.tag_search_index = ''
	or 
	ttr.tag_search_index = t.title)
  order by ttr.id desc
  `;
  const response = await client.query(query);
  return response.rows;
}

async function createCRNATagSearchIndexFromLevelId(params) {
  const { client, levelId } = params;
  const level = await getCRNATagAndTagTagRel({ client, id: levelId });
  const topic = await getCRNATagAndTagTagRel({ client, id: level.parent_id });
  const category = await getCRNATagAndTagTagRel({
    client,
    id: topic.parent_id,
  });
  return `${category.title}-${topic.title}-${level.title}`;
}

async function createCRNATagSearchIndexFromTopicId(params) {
  const { client, topicId } = params;
  const topic = await getCRNATagAndTagTagRel({ client, id: topicId });
  const category = await getCRNATagAndTagTagRel({
    client,
    id: topic.parent_id,
  });
  return `${category.title}-${topic.title}`;
}

async function getCRNATagAndTagTagRel(params) {
  const { client, id } = params;
  const query = `SELECT t.*, ttr.tag_search_index, ttr.parent_id, ttr.id as tag_tag_id  FROM "crna_tag" t 
  INNER JOIN crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
  WHERE t.id = $1`;
  const result = await client.query(query, [id]);
  if (result.rows.length === 0) return null;
  return result.rows[0];
}

async function updateCRNAById(client, id, array) {
  let columns = '';
  array.forEach((element) => {
    if (typeof element.value !== 'string')
      columns += `"${element.column}" = ${element.value},`;
    else columns += `"${element.column}" = '${element.value}'`;
  });
  const query = `UPDATE "crna_tag_tag_rel" SET ${columns} WHERE id = ${id}`;
  const result = await client.query(query);
  return result;
}

async function syncSRNATagSearchIndexes(params) {
  const { client } = params;

  const response = await fetchSRNACurruptedLevelsAndLessons({
    client,
  });

  for (let record of response) {
    if (record.type === 'lesson') {
      const searchIndex = await createSRNATagSearchIndexFromLevelId({
        client,
        levelId: record.parent_id,
      });
      const tsi = `${searchIndex}-${record.title}`;
      await updateSRNAById(client, record.id, [
        {
          column: 'tag_search_index',
          value: tsi,
        },
      ]);
    } else {
      const searchIndex = await createSRNATagSearchIndexFromTopicId({
        client,
        topicId: record.parent_id,
      });
      const tsi = `${searchIndex}-${record.title}`;
      await updateSRNAById(client, record.id, [
        {
          column: 'tag_search_index',
          value: tsi,
        },
      ]);
    }
  }

  const lessonCount = response.filter((item) => item.type === 'lesson').length;
  const levelCount = response.filter((item) => item.type === 'level').length;
  console.log('Updated SRNA Records.');
  console.log('Lesson Count: ', lessonCount);
  console.log('Level Count: ', levelCount);
}

async function syncCRNATagSearchIndexes(params) {
  const { client } = params;

  const response = await fetchCRNACurruptedLevelsAndLessons({
    client,
  });

  for (let record of response) {
    if (record.type === 'lesson') {
      const searchIndex = await createCRNATagSearchIndexFromLevelId({
        client,
        levelId: record.parent_id,
      });
      const tsi = `${searchIndex}-${record.title}`;
      await updateCRNAById(client, record.id, [
        {
          column: 'tag_search_index',
          value: tsi,
        },
      ]);
    } else {
      const searchIndex = await createCRNATagSearchIndexFromTopicId({
        client,
        topicId: record.parent_id,
      });
      const tsi = `${searchIndex}-${record.title}`;
      await updateCRNAById(client, record.id, [
        {
          column: 'tag_search_index',
          value: tsi,
        },
      ]);
    }
  }

  const lessonCount = response.filter((item) => item.type === 'lesson').length;
  const levelCount = response.filter((item) => item.type === 'level').length;
  console.log('Updated CRNA Records.');
  console.log('Lesson Count: ', lessonCount);
  console.log('Level Count: ', levelCount);
}

async function syncTagSearchIndexes(params) {
  await syncSRNATagSearchIndexes(params);
  await syncCRNATagSearchIndexes(params);
}

module.exports = { syncTagSearchIndexes };
