const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const { mergeWithTimestamp } = require('../utils/evaluationForm');

class CrnaUserTagDal {
  static async sequenceHandler(_pool) {
    const query = `
      DO $$
      DECLARE
        seq_name TEXT;
        max_id BIGINT;
      BEGIN
        SELECT pg_get_serial_sequence('crna_user_tag', 'id') INTO seq_name;
        SELECT COALESCE(MAX(id), 0) INTO max_id FROM crna_user_tag;
        IF seq_name IS NOT NULL THEN
          IF max_id = 0 THEN
            EXECUTE format('SELECT setval(%L, 1, false)', seq_name);
          ELSE
            EXECUTE format('SELECT setval(%L, %s)', seq_name, max_id);
          END IF;
        END IF;
      END$$;
    `;
    await _pool.query(query);
  }
  
  static async create(params) {
    await this.sequenceHandler(pool);
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "crna_user_tag" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getTagUserTag(tagId, userId) {
    const query = `
      SELECT 
        t.id, t.title, t.type, ttr.parent_id, t.content,
        t.abbreviation, t.icon,
        t.status, 0 as progress, t.reference, t.total_no_of_questions,
        COALESCE(ut.user_answer_count, 0) AS user_answer_count  
        from crna_tag t inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
        left join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }

  static async getLessonUserTag(tagId, userId) {
    const query = `
      SELECT 
        ut.user_answer_count  
        from crna_tag t inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
        inner join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 and ut.tag_type = 'topic'
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }

  static async getByUserIdAndTagId(params) {
    const query = `SELECT * FROM "crna_user_tag" WHERE user_id = $1 AND tag_id = $2`;
    const result = await pool.query(query, [params.user_id, params.tag_id]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getFlawlessQuestionsForLesson(lessonId, userId) {
    const query = ` 
      select 
      CAST(COUNT(*) AS INTEGER) AS user_tag_count 
      from "crna_user_tag" ut 
      inner join crna_tag_tag_rel ttr on (ut.tag_id = ttr.tag_id) 
      where ut.flawless = false AND ut.user_id = $2 
      and ttr.parent_id = $1
    `;
    const result = await pool.query(query, [lessonId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0].user_tag_count;
  }

  static async updateById(id, array) {
    let columns = '';
    array.forEach((element) => {
      let value = element.value;
      // Format DateTime/Date objects to ISO
      if (value instanceof Date || DateTime.isDateTime(value)) {
        value = DateTime.fromJSDate(new Date(value)).toFormat('yyyy-MM-dd HH:mm:ss.SSS');
      }
  
      if (typeof value === 'string') {
        columns += `"${element.column}" = '${value}',`;
      } else {
        columns += `"${element.column}" = ${value},`;
      }
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "crna_user_tag" SET ${columns} WHERE id = ${id}`;
    const result = await pool.query(query);
    return result;
  }

  static async getTagUserTagColsSpecific(params) {
    const { tagId, userId, cols=['*'] } = params;
    const query = `
      SELECT 
        ${cols}
        from crna_tag t inner join crna_tag_tag_rel ttr on (t.id = ttr.tag_id) 
        left join crna_user_tag ut on (t.id = ut.tag_id) AND ut.user_id = $2
        where t.id = $1 
    `;
    const result = await pool.query(query, [tagId, userId]);
    return result.rows[0];
  }

  static async findUserCompletedLessonsData({ userId, startLimit }) {
    startLimit.setUTCHours(0, 0, 0, 0);
    const formattedDate = startLimit
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    const query = `
      WITH RECURSIVE completed_lessons AS (
        SELECT tag_id AS lesson_id
        FROM crna_user_tag
        WHERE user_id = $1
          AND tag_type = 'lesson'
          AND is_lesson_complete = true
          AND created_at >= $2
      ),
      tag_path AS (
        -- Initial query: get immediate relationships
        SELECT r.tag_id, r.parent_id, r.type, r.tag_id AS lesson_id
        FROM crna_tag_tag_rel r
        WHERE r.tag_id IN (SELECT lesson_id FROM completed_lessons)

        UNION ALL

        -- Recursive part: get parent relationships
        SELECT r.tag_id, r.parent_id, r.type, tp.lesson_id
        FROM crna_tag_tag_rel r
        INNER JOIN tag_path tp ON r.tag_id = tp.parent_id
      )
      SELECT DISTINCT
        lesson_id,
        tag_id
      FROM tag_path
      WHERE type = 'topic'
    `;

    const result = await pool.query(query, [userId, formattedDate]);
    return result.rows.length ? result.rows : null;
  }
  
  static async getPendingCESubmissions(userIds) {
    const query = `
        SELECT id, user_id, tag_id, evaluation_form_payload, aana_evaluation_form_response FROM "crna_user_tag"
        WHERE aana_evaluation_form_status = 'pending'
        AND tag_type = 'topic'
        AND user_id = ANY($1::int[])
    `;
    const result = await pool.query(query, [userIds]);
    return result.rows
  }
  
  static async UpdateCrnaUserTags(userSubmissions, status, payload, response) {
    if (userSubmissions.length === 0) return;

    const now = new Date();

    const values = userSubmissions.map(submission => [
        submission.id,
        status,
        JSON.stringify(mergeWithTimestamp(submission.evaluation_form_payload || {}, payload)),
        JSON.stringify(mergeWithTimestamp(submission.aana_evaluation_form_response || {}, response)),
        now,
    ]);

    //  Generate placeholders
    const placeholders = values
        .map((_, i) => `($${i * 5 + 1}::INT, $${i * 5 + 2}::aana_evaluation_form_status_enum, $${i * 5 + 3}::JSONB, $${i * 5 + 4}::JSONB, $${i * 5 + 5}::TIMESTAMP)`)
        .join(', ');

    values.map((value) => console.log(value[3]))
    const updateQuery = `
    UPDATE crna_user_tag AS t
    SET
      aana_evaluation_form_status = v.status::aana_evaluation_form_status_enum,
      evaluation_form_payload = v.payload,
      aana_evaluation_form_response = v.response,
      updated_at = v.updated_at::timestamp
    FROM (
      VALUES ${placeholders}
    ) AS v(id, status, payload, response, updated_at)
    WHERE t.id = v.id :: integer
  `;

    const flatValues = values.flat();

    await pool.query(updateQuery, flatValues);
  }

  static async getByIndex(index, value) {
    const query = `SELECT * FROM "crna_user_tag" WHERE "${index}" = $1`;
    const result = await pool.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }
}

module.exports = { CrnaUserTagDal };
