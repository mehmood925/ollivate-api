const { DateTime } = require('luxon');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const ERROR_CODES = require('../constant/error-messages');
const { logger } = require('../utils/logger');
const CustomError = require('../utils/error');
const { TagDal } = require('./tag');
const { UserStarredDal } = require('./userStarred');

class ExamDal {
  static async FetchExamStarredQuestions(topics, question_count, userId) {
    const topicsPlaceholders = topics === null ? null : topics.join(', ');
    let baseQuery = `
      WITH RECURSIVE tag_hierarchy AS (
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        ${topicsPlaceholders ? `WHERE t.id IN (${topicsPlaceholders})` : ''}
    
        UNION ALL
    
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
      )
      SELECT * FROM (
        SELECT DISTINCT 
          q.id AS question_id,
          q.title AS question_title,
          q.reference,
          q.format as question_type,
          q.title as statement,
          COALESCE(q.icon, '') AS icon,
          COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
          COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
          q.status as metadata_status,
          q.hint,
          q.rationale as rational,
          q.version AS question_version,
          jsonb_agg(
            DISTINCT jsonb_build_object(
              'optionId', qo.id,
              'optionText', qo.option
            )
          ) AS options,
          ttopic.title AS topic,
          tcategory.title AS category,
          tdomain.title AS domain
        FROM tag q
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = q.id
        INNER JOIN tag_tag_rel ttrlsn ON ttrlsn.tag_id = ttr.parent_id
        INNER JOIN tag_tag_rel ttrlvl ON ttrlvl.tag_id = ttrlsn.parent_id
        INNER JOIN tag_tag_rel ttrtopic ON ttrtopic.tag_id = ttrlvl.parent_id
        INNER JOIN tag ttopic ON ttopic.id = ttrtopic.tag_id
        INNER JOIN tag_tag_rel ttrcategory ON ttrcategory.tag_id = ttrtopic.parent_id
        INNER JOIN tag tcategory ON tcategory.id = ttrcategory.tag_id
        INNER JOIN tag_tag_rel ttrdomain ON ttrdomain.tag_id = ttrcategory.parent_id
        INNER JOIN tag tdomain ON tdomain.id = ttrdomain.tag_id
        INNER JOIN question_option qo ON q.id = qo.question_id
        INNER JOIN user_starred us ON us.tag_id = q.id AND us.user_id = ${userId}
        INNER JOIN user_questions_backlog uqb ON uqb.question_id = q.id AND uqb.user_id = ${userId}
        WHERE 
        ${topicsPlaceholders ? `ttr.parent_id IN (SELECT id FROM tag_hierarchy) AND` : ''}  
          q.type = 'question'
        GROUP BY 
          q.id, ttr.parent_id, ttrlvl.tag_id, ttopic.title, tcategory.title, tdomain.title
      ) As subquery
      ORDER BY RANDOM()
      LIMIT ${question_count}
    `;
    const finalQuery = baseQuery;
    const result = await pool.query(finalQuery);
    return result.rows;
  }

  static async FetchExamNotesQuestions(topics, question_count, userId) {
    const topicsPlaceholders = topics === null ? null : topics.join(', ');
    let baseQuery = `
      WITH RECURSIVE tag_hierarchy AS (
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        ${topicsPlaceholders ? `WHERE t.id IN (${topicsPlaceholders})` : ''}
        
        UNION ALL
    
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
      )
      SELECT * FROM (
        SELECT DISTINCT 
          q.id AS question_id,
          q.title AS question_title,
          q.reference,
          q.format as question_type,
          q.title as statement,
          COALESCE(q.icon, '') AS icon,
          COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
          COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
          q.status as metadata_status,
          q.hint,
          q.rationale as rational,
          q.version AS question_version,
          jsonb_agg(
            DISTINCT jsonb_build_object(
              'optionId', qo.id,
              'optionText', qo.option
            )
          ) AS options,
          ttopic.title AS topic,
          tcategory.title AS category,
          tdomain.title AS domain
        FROM tag q
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = q.id
        INNER JOIN tag_tag_rel ttrlsn ON ttrlsn.tag_id = ttr.parent_id
        INNER JOIN tag_tag_rel ttrlvl ON ttrlvl.tag_id = ttrlsn.parent_id
        INNER JOIN tag_tag_rel ttrtopic ON ttrtopic.tag_id = ttrlvl.parent_id
        INNER JOIN tag ttopic ON ttopic.id = ttrtopic.tag_id
        INNER JOIN tag_tag_rel ttrcategory ON ttrcategory.tag_id = ttrtopic.parent_id
        INNER JOIN tag tcategory ON tcategory.id = ttrcategory.tag_id
        INNER JOIN tag_tag_rel ttrdomain ON ttrdomain.tag_id = ttrcategory.parent_id
        INNER JOIN tag tdomain ON tdomain.id = ttrdomain.tag_id
        INNER JOIN question_option qo ON q.id = qo.question_id
        INNER JOIN user_note un ON un.tag_id = q.id AND un.user_id = ${userId}
        INNER JOIN user_questions_backlog uqb ON uqb.question_id = q.id AND uqb.user_id = ${userId}
        WHERE 
          ${topicsPlaceholders ? `ttr.parent_id IN (SELECT id FROM tag_hierarchy) AND` : ''}  
          q.type = 'question'
        GROUP BY 
          q.id, ttr.parent_id, ttrlvl.tag_id, ttopic.title, tcategory.title, tdomain.title
      ) As subquery
       ORDER BY RANDOM()
      LIMIT ${question_count}
    `;
    const finalQuery = baseQuery;
    const result = await pool.query(finalQuery);
    return result.rows;
  }

  static async FetchExamNormalQuestions(
    topics,
    question_count,
    userId,
    questionIds,
  ) {
    const topicsPlaceholders = topics === null ? null : topics.join(', ');
    const questionPlaceholders =
      questionIds.length > 0 ? questionIds.join(', ') : null;
    let baseQuery = `
      WITH RECURSIVE tag_hierarchy AS (
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        ${topicsPlaceholders ? `WHERE t.id IN (${topicsPlaceholders})` : ''}
        --WHERE t.id IN (${topicsPlaceholders})
    
        UNION ALL
    
        SELECT t.id, t.title, t.type, ttr.parent_id
        FROM tag t
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = t.id
        INNER JOIN tag_hierarchy th ON th.id = ttr.parent_id
      )
      SELECT * FROM (
        SELECT DISTINCT 
          q.id AS question_id,
          q.title AS question_title,
          q.reference,
          q.format as question_type,
          q.title as statement,
          COALESCE(q.icon, '') AS icon,
          COALESCE(q.images_url->>'hintUrl', '') AS hint_url,
          COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_url,
          q.status as metadata_status,
          q.hint,
          q.rationale as rational,
          q.version AS question_version,
          jsonb_agg(
            DISTINCT jsonb_build_object(
              'optionId', qo.id,
              'optionText', qo.option
            )
          ) AS options,
          ttopic.title AS topic,
          tcategory.title AS category,
          tdomain.title AS domain
        FROM tag q
        INNER JOIN tag_tag_rel ttr ON ttr.tag_id = q.id
        INNER JOIN tag_tag_rel ttrlsn ON ttrlsn.tag_id = ttr.parent_id
        INNER JOIN tag_tag_rel ttrlvl ON ttrlvl.tag_id = ttrlsn.parent_id
        INNER JOIN tag_tag_rel ttrtopic ON ttrtopic.tag_id = ttrlvl.parent_id
        INNER JOIN tag ttopic ON ttopic.id = ttrtopic.tag_id
        INNER JOIN tag_tag_rel ttrcategory ON ttrcategory.tag_id = ttrtopic.parent_id
        INNER JOIN tag tcategory ON tcategory.id = ttrcategory.tag_id
        INNER JOIN tag_tag_rel ttrdomain ON ttrdomain.tag_id = ttrcategory.parent_id
        INNER JOIN tag tdomain ON tdomain.id = ttrdomain.tag_id
        INNER JOIN question_option qo ON q.id = qo.question_id
        WHERE 
          ${topicsPlaceholders ? `ttr.parent_id IN (SELECT id FROM tag_hierarchy) AND` : ''}  
          q.type = 'question'
    `;
    if (questionPlaceholders) {
      baseQuery += `
        AND 
          q.id NOT IN (${questionPlaceholders})
        `;
    }
    baseQuery += `
        GROUP BY 
          q.id, ttr.parent_id, ttrlvl.tag_id, ttopic.title, tcategory.title, tdomain.title
        ) AS subquery
      ORDER BY RANDOM()
      LIMIT ${question_count}
    `;
    const finalQuery = baseQuery;
    const result = await pool.query(finalQuery);
    return result.rows;
  }

  static async createExam(params) {
    const client = await pool.connect();
    try {
      const {
        topics,
        userId,
        title,
        isGameMode,
        starred,
        notes,
        timer,
        hierarchy,
        questions,
        preExamId
      } = params;

      await client.query('BEGIN');

      const examObj = {
        user_id: userId,
        title,
        is_game_mode: isGameMode,
        question_count: questions.length,
        timer,
        hierarchy,
        starred,
        notes,
        exam_started_at: new Date(),
        status: CONSTANTS.EXAM_IN_PROGRESS,
        ...preExamId ? { pre_exam_id: preExamId } : {}
      };
      const examKeys = Object.keys(examObj).map((key) => `"${key}"`);
      const examValues = Object.values(examObj);
      const examPlaceholders = examKeys.map((_, index) => `$${index + 1}`);

      const examQuery =
        'INSERT INTO "exam" (' +
        examKeys.join(', ') +
        ') VALUES (' +
        examPlaceholders.join(', ') +
        ') RETURNING *;';

      const examResponse = await client.query(examQuery, examValues);
      const exam = examResponse.rows[0];
      if (topics?.length > 0) {
        for (let topicId of topics) {
          const examTopicObj = {
            exam_id: exam.id,
            topic_id: topicId,
          };

          const examTpoicKeys = Object.keys(examTopicObj).map(
            (key) => `"${key}"`,
          );
          const examTopicValues = Object.values(examTopicObj);
          const examTopicPlaceholders = examTpoicKeys.map(
            (_, index) => `$${index + 1}`,
          );

          const examTopicQuery =
            'INSERT INTO "exam_topic" (' +
            examTpoicKeys.join(', ') +
            ') VALUES (' +
            examTopicPlaceholders.join(', ') +
            ') RETURNING *;';

          await client.query(examTopicQuery, examTopicValues);
        }
      }
      const userTagProgressObj = {
        user_id: userId,
        key: CONSTANTS.CACHE_EXAM,
        exam_id: exam.id,
        total_questions: questions.length,
        answered_questions: 0,
        progress: 0,
        xp_achieved: 0,
        questions: { questions },
      };
      const userTagProgressKeys = Object.keys(userTagProgressObj).map(
        (key) => `"${key}"`,
      );
      const userTagProgressValues = Object.values(userTagProgressObj);
      const userTagProgressPlaceholders = userTagProgressKeys.map(
        (_, index) => `$${index + 1}`,
      );

      const userTagProgressQuery =
        'INSERT INTO "user_exam_progress" (' +
        userTagProgressKeys.join(', ') +
        ') VALUES (' +
        userTagProgressPlaceholders.join(', ') +
        ') RETURNING *;';

      const userTagProgressResponse = await client.query(
        userTagProgressQuery,
        userTagProgressValues,
      );
      const userTagProgress = userTagProgressResponse.rows[0];
      await client.query('COMMIT');
      return userTagProgress.exam_id;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.info(`Transaction failed for create Exam`);
      logger.info(error.message);
      throw new CustomError(ERROR_CODES.COULD_NOT_SAVE_DATA_IN_DB);
    } finally {
      client.release();
    }
  }

  static listExamsQueryFilteration(params) {
    const { title, isGameMode, status } = params;
    let whereClauses = [];
    if (Array.isArray(title) && title.length > 0) {
      const titleConditions = title.map((n) => `e.title ILIKE '%${n}%'`);
      whereClauses.push(`(${titleConditions.join(' OR ')})`);
    }
    if (Array.isArray(status) && status.length > 0) {
      let progressConditions = [];

      if (status.includes('open')) {
        progressConditions.push('utp.progress = 0');
      }
      if (status.includes('inprogress')) {
        progressConditions.push('utp.progress > 0 AND utp.progress < 100');
      }
      if (status.includes('complete')) {
        progressConditions.push('utp.progress = 100');
      }

      if (progressConditions.length > 0) {
        whereClauses.push(`(${progressConditions.join(' OR ')})`);
      }
    }
    if (Array.isArray(isGameMode) && isGameMode.length > 0) {
      const isGameModeList = isGameMode.map((n) => `${n}`).join(', ');
      whereClauses.push(`e.is_game_mode IN (${isGameModeList})`);
    }

    return whereClauses;
  }

  static generateListExamsQuery(params) {
    const { page, limit } = params.filters;
    let { userId } = params;
    const offset = (page - 1) * limit;
    let baseQuery = `
      SELECT 
        e.id, 
        e.title,
        e.is_game_mode,
        e.question_count,
        e.hierarchy,
        e.timer,
        e.created_at,
        e.status,
        e.exam_started_at,
        CASE 
          WHEN e.pre_exam_id IS NULL THEN false 
          ELSE true 
        END AS is_pre_exam,
        COALESCE(EXTRACT(EPOCH FROM NOW() - exam_started_at) > (question_count * timer), false) AS is_exam_expired
      FROM exam e
      INNER JOIN user_exam_progress utp on e.id = utp.exam_id
    `;
    let whereClauses = this.listExamsQueryFilteration(params.filters);

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
      baseQuery += ` AND e.user_id = ${userId} AND e.is_deleted = false`;
    } else {
      baseQuery += ` WHERE e.user_id = ${userId} AND e.is_deleted = false`;
    }
    baseQuery+=' ORDER BY e.exam_started_at DESC'
    let countQuery = `SELECT COUNT(*) AS total_row_count FROM (${baseQuery}) AS subquery `;

    const paginatedQuery = `${baseQuery} LIMIT ${limit} OFFSET ${offset};`;
    return {
      paginatedQuery,
      countQuery,
    };
  }

  static async fetchByQuery(query) {
    const { paginatedQuery, countQuery } = query;
    const result = await pool.query(paginatedQuery);
    const count = await pool.query(countQuery);
    return {
      row_count: result.rowCount,
      total_row_count: count.rows[0].total_row_count * 1,
      rows: result.rows,
    };
  }

  static async getExamById(params) {
    const { examId, userId } = params;
    const query = `
      SELECT 
        e.id, 
        e.title,
        utp.questions,
        timer,
        e.is_game_mode,
        exam_started_at,
        last_question_attempted_at,
        question_count,
        CASE 
          WHEN e.pre_exam_id IS NULL THEN false 
          ELSE true 
        END AS is_pre_exam
      FROM exam e
      INNER JOIN user_exam_progress utp on e.id = utp.exam_id
      WHERE e.id = $1 AND utp.user_id = $2 AND e.is_deleted = false
    `;
    const result = await pool.query(query, [examId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getExamSummary(params) {
    const { examId, userId } = params;
    const query = `
      SELECT 
        e.id, 
        e.title,
        utp.questions,
        utp.progress,
        utp.xp_achieved,
        e.is_game_mode
      FROM exam e
      INNER JOIN user_exam_progress utp on e.id = utp.exam_id
      WHERE e.id = $1 AND utp.user_id = $2 AND e.is_deleted = false
    `;
    const result = await pool.query(query, [examId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getExamDataById(params) {
    const { examId, userId } = params;
    const query = `
      SELECT 
        e.id,
        e.is_game_mode,
        e.question_count,
        e.starred,
        e.notes,
        e.timer,
        e.pre_exam_id,
        CASE 
          WHEN COUNT(et.topic_id) = 0 THEN NULL 
          ELSE ARRAY_AGG(et.topic_id) 
        END AS topics
      FROM exam e
      LEFT JOIN exam_topic et ON e.id = et.exam_id
      WHERE e.id = $1 AND e.user_id = $2 AND e.is_deleted = false
      GROUP BY e.id, e.is_game_mode, e.question_count, e.starred, e.notes;
    `;
    const result = await pool.query(query, [examId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async deleteExam(params) {
    const { examId, userId } = params;
    const query = `
      UPDATE 
        exam
      SET 
        is_deleted = true
      WHERE 
        id = $1
      AND
        is_deleted = false
      AND
        user_id = $2
      RETURNING id;  
    `;
    const result = await pool.query(query, [examId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async listQuestionsByExam(params) {
    const { examId, userId } = params;
    const query = `
      SELECT 
        e.id, 
        e.title,
        e.is_game_mode,
        e.timer,
        e.exam_started_at,
        utp.total_questions,
        utp.answered_questions,
        utp.progress,
        utp.xp_achieved,
        utp.questions
      FROM exam e
      INNER JOIN user_exam_progress utp on e.id = utp.exam_id
      WHERE e.id = $1 AND utp.user_id = $2 AND e.is_deleted = false
    `;
    const result = await pool.query(query, [examId, userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async updateUserExamProgress(data) {
    const query = `
        UPDATE "user_exam_progress" 
        SET 
            "answered_questions" = $1, 
            "progress" = $2, 
            "xp_achieved" = $3, 
            questions = jsonb_build_object('questions', $4::jsonb)
        WHERE exam_id = $5;
    `;

    const result = await pool.query(query, [
      data.answeredQuestions,
      parseFloat(data.progress.toFixed(2)),
      data.xpAchieved,
      JSON.stringify(data.questions),
      data.id,
    ]);
    return result;
  }

  static async getCurrentDateExams(params) {
    const { userId } = params;
    const query = `
      SELECT 
        e.id, 
        e.created_at
      FROM exam e
      WHERE e.user_id = $1 
      AND created_at::DATE = CURRENT_DATE
      --AND e.is_deleted = false
      AND e.pre_exam_id IS NULL
      ORDER BY e.created_at DESC
    `;
    const result = await pool.query(query, [userId]);
    if (result.rows.length === 0) return null;
    return result.rows;
  }

  static async updateExamByFilter(params) {
    const { filter, data } = params;
    const qParams = [];
    let query = `
      UPDATE 
        exam
      SET 
    `;
  
    // Build SET clause properly
    const setClauses = Object.entries(data).map(([key, val], index) => {
      qParams.push(val);
      return `${key}=$${index + 1}`;
    });
    query += setClauses.join(', '); // no trailing comma
  
    // Build WHERE clause
    let whereClause = '1=1';
    Object.entries(filter).forEach(([key, val], index) => {
      whereClause += ` AND ${key}=$${qParams.length + 1}`;
      qParams.push(val);
    });
  
    query += ` WHERE ${whereClause}`;  
    const result = await pool.query(query, qParams);
    if (!result.rows.length) return null;
    return result.rows.pop();
  }

  static async closeExpiredInProgressExams() {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const expiredExamsQuery = `
        UPDATE exam
        SET status = $1
        WHERE EXTRACT(EPOCH FROM NOW() - exam_started_at) > (question_count * timer)
          AND status = $2
        RETURNING id
      `;
      const expiredExamsResult = await client.query(expiredExamsQuery, [CONSTANTS.EXAM_SYSTEM_CLOSED, CONSTANTS.EXAM_IN_PROGRESS]);
      const ids = expiredExamsResult.rows.map(row => row.id);
      if (ids.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const userExamProgressQuery = `
        SELECT id, questions
        FROM user_exam_progress
        WHERE exam_id = ANY($1)
      `;
      const progressResult = await client.query(userExamProgressQuery, [ids]);

      const updatePromises = progressResult.rows.map(row => {
        const updatedQuestions = row.questions.questions.map(q => ({
          ...q,
          isAttempted: true,
        }));
        return client.query(
          'UPDATE user_exam_progress SET questions = $1 WHERE id = $2',
          [{ questions: updatedQuestions }, row.id]
        );
      });
      await Promise.all(updatePromises);

      await client.query('COMMIT');
      return ids;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }


  static async getPreExams(params) {
    const { type, page = 1, limit = 10 } = params;
    const offset = (page - 1) * limit;
  
    const baseQuery = `
      SELECT id, title, question_count
      FROM pre_exam
      WHERE type = $1
      LIMIT $2 OFFSET $3
    `;
  
    const countQuery = `
      SELECT COUNT(*) AS total_row_count
      FROM pre_exam
      WHERE type = $1
    `;

    const [preExamsResult, countResult] = await Promise.all([
      pool.query(baseQuery, [type, limit, offset]),
      pool.query(countQuery, [type])
    ]);
    const totalRows = countResult.rows[0].total_row_count;
    const totalPages = Math.ceil(totalRows / limit);
    return {
      rows: preExamsResult.rows,
      totalPages,
      currentPage: page,
      totalRows
    };
  }


  static async fetchPreExamQuestions(id) {
    const query = `
      SELECT questions 
      FROM pre_exam 
      WHERE id = $1
    `;
    const result = await pool.query(query, [id]);
    if (result.rows.length === 0) return null;

    const questions = result.rows[0].questions;

    const questionIds = questions.map(q => q.question_id);
    const placeholders = questionIds.map((_, idx) => `$${idx + 1}`).join(',');
    const optionsQuery = `
      SELECT id AS "optionId", option AS "optionText", question_id 
      FROM question_option 
      WHERE question_id IN (${placeholders})
    `;
    const optionsResult = await pool.query(optionsQuery, questionIds);
    const options = optionsResult.rows;
    const optionsByQuestion = options.reduce((acc, opt) => {
      if (!acc[opt.question_id]) acc[opt.question_id] = [];
      acc[opt.question_id].push({
        optionId: opt.optionId,
        optionText: opt.optionText,
      });
      return acc;
    }, {});

    questions.forEach(q => {
      q.options = optionsByQuestion[q.question_id] || [];
      q.questionId = parseInt(q.question_id);
    });

    return questions;
  }

  static async preExamExists(id) {
    const query = `
      SELECT id,title,question_count from pre_exam
      WHERE id = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows.length === 1

  }
}

module.exports = { ExamDal };
