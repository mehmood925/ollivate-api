const { DateTime } = require('luxon');
const ERROR_CODES = require('../constant/error-messages');
const CustomError = require('../utils/error');
const pool = require('../utils/database');
const { CONSTANTS } = require('../constant/constant');
const errorMessages = require('../constant/error-messages');
const { getTableName } = require('../utils/common');
const { UserTokensDal } = require('./userTokens');

class UserDal {
  static async create(params) {
    const keys = Object.keys(params).map((key) => `"${key}"`);
    const values = Object.values(params);
    const placeholders = keys.map((_, index) => `$${index + 1}`);
    const query =
      'INSERT INTO "user" (' +
      keys.join(', ') +
      ') VALUES (' +
      placeholders.join(', ') +
      ') RETURNING *;';
    const response = await pool.query(query, values);
    return response.rows[0];
  }

  static async getByIndex(index, value, client) {
    if(!client) client = pool
    const query = `SELECT * FROM "user" WHERE "${index}" = $1`;
    const result = await client.query(query, [value]);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async getAllByIndex(index, value, client) {
    if(!client) client = pool
    const query = `SELECT * FROM "user" WHERE "${index}" = $1`;
    const result = await client.query(query, [value]);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async updateById(id, array, client) {
    if(!client) client = pool
    let columns = '';
    array.forEach((element) => {
      if (typeof element.value !== 'string')
        columns += `"${element.column}" = ${element.value},`;
      else columns += `"${element.column}" = '${element.value}',`;
    });
    columns += `"updated_at" = '${DateTime.now().toFormat(
      'yyyy-MM-dd HH:mm:ss.SSS',
    )}'`;
    const query = `UPDATE "user" SET ${columns} WHERE id = ${id} `;
    const result = await client.query(query);
    return result;
  }

  static async deleteById(id) {
    const result = await pool.query(
      'UPDATE "user" SET is_active = false WHERE id = $1 RETURNING *',
      [id],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
     // Remove all stored tokens
     await UserTokensDal.deleteByIndex('user_id', id)
    return true;
  }

  static async deleteByIndex(index, value) {
    const result = await pool.query(
      `DELETE FROM "user" WHERE "${index}" = $1 RETURNING *`,
      [value],
    );
    if (result.rows.length === 0) {
      throw new CustomError(ERROR_CODES.RECORD_NOT_FOUND);
    }
    return true;
  }

  static async getUserRank(id) {
    const query = `
      WITH RankedScores AS (
      SELECT id, display_name, xp_achieved, graduation_year, school_id, state, RANK() OVER (ORDER BY xp_achieved DESC) AS rank FROM "user")
      SELECT * FROM RankedScores
      WHERE id = ${id};
      `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static filterMapping = {
    state: 'state',
    school: 'school_id',
    graduation_year: 'graduation_year'
  }
  
  static #accommodateFiltersInLeaderBoardStatsQuery(whereClause, qParams, filter={}, user){
    if(filter.main && filter.main !== 'all') {
      const filterVal = this.filterMapping[filter.main]
      if(!user[filterVal]) throw new CustomError(errorMessages.FIELD_NOT_ADDED(filter.main))
      whereClause += ` AND ${filterVal} = $${qParams.length + 1}`;
      qParams.push(user[filterVal])
    };

    if(filter.school) {
      const schoolIds = filter.school.split(',').map(id => Number(id));
      const placeholders = schoolIds.map((_, index) => `$${qParams.length + index + 1}`).join(', ');
  
      const filterVal = this.filterMapping['school']
      whereClause += ` AND ${filterVal} IN (${placeholders})`;
      qParams.push(...schoolIds)
    };

    if (filter.date) {
      
      const timezone = user.timezone || 'UTC'; // Default to UTC if user timezone is not provided
      const currentDate = DateTime.now().setZone(timezone);
  
      let startDate, endDate;
  
      switch (filter.date) {
          case 'date':
              // Start of the current day (midnight UTC)
              startDate = DateTime.utc().startOf('day').toJSDate();
              // End of the current day (based on user's timezone)
              endDate = currentDate.endOf('day').toJSDate();
              break;
  
          case 'month_to_date':
              // Start of the current month (midnight UTC)
              startDate = DateTime.utc().startOf('month').toJSDate();
              // End of the current day (based on user's timezone)
              endDate = currentDate.endOf('day').toJSDate();
              break;
  
          case 'year_to_date':
              // Start of the current year (midnight UTC)
              startDate = DateTime.utc().startOf('year').toJSDate();
              // End of the current day (based on user's timezone)
              endDate = currentDate.endOf('day').toJSDate();
              break;
      }
  
      // Add date filter to the WHERE clause
      whereClause += ` AND EXISTS (
          SELECT 1 
          FROM ${getTableName('user_response', user.role_title)} ur
          WHERE ur.user_id = u.id
            AND ur.created_at BETWEEN $${qParams.length + 1} AND $${qParams.length + 2}
      )`;
      qParams.push(startDate, endDate);
    }
    
    return{
      where: whereClause,
      qParams
    }
  }

  static async getLeaderBoardPaginationParams(user, filter) {

    let whereClause = 'role_id=$2';
    const qParams = [user.id, user.role_id, CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS];

    const { where } = this.#accommodateFiltersInLeaderBoardStatsQuery(whereClause, qParams, filter, user);
    whereClause = where;

    const query = `
      WITH RankedUsers AS (
          SELECT 
              u.id,
              u.display_name, 
              u.xp_achieved,
              u.graduation_year,
              s.name AS school,
              u.state,
              ROW_NUMBER() OVER (ORDER BY u.xp_achieved DESC, u.id) AS rank
          FROM "user" AS u
          LEFT JOIN "school" AS s
            ON s.id = u.school_id
          WHERE ${whereClause}
      ),
      LoggedInUserPosition AS (
          SELECT rank AS logged_in_rank
          FROM RankedUsers
          WHERE id = $1
      ),
      TotalUsers AS (
          SELECT COUNT(*) AS total_users FROM RankedUsers
      )
      SELECT 
          t.total_users,
          l.logged_in_rank,
          CEIL((l.logged_in_rank - 1) / $3) AS pages_before,
          CEIL((t.total_users - l.logged_in_rank - $3) / CAST($3 AS FLOAT)) AS pages_after
      FROM LoggedInUserPosition l
      CROSS JOIN TotalUsers t;
    `;

    const result = await pool.query(query, qParams);
    if (!result.rows.length) return { totalRecords: [], pagesBefore: 0, pagesAfter: 0 };

    const { total_users, logged_in_rank, pages_before, pages_after } = result.rows[0];

    return {
        totalRecords: Number(total_users),
        loggedInRank: Number(logged_in_rank ?? 0),
        pagesBefore: pages_before,
        pagesAfter: pages_after
    };
  }

  static async getLeaderboardStats(user, filter, pagination={}) {
    let whereClause = 'role_id=$2';
    const qParams = [user.id, user.role_id];
    const surroundingUsersLimit = CONSTANTS.LEADER_BOARD_STANDING_SURROUNDING_USERS;
    const { where } = this.#accommodateFiltersInLeaderBoardStatsQuery(whereClause, qParams, filter, user);
    whereClause = where;

    const { limit, skip } = pagination;
    let surroundingWhereClause = "1=1";
    if(!limit){
      surroundingWhereClause += ` AND ru.rank BETWEEN GREATEST(1, lup.logged_in_rank - ${surroundingUsersLimit}) AND lup.logged_in_rank + ${surroundingUsersLimit}`
    }
    let query = `
      WITH RankedUsers AS (
        SELECT 
            u.id,
            u.display_name, 
            u.xp_achieved,
            u.graduation_year,
            s.name AS school,
            u.state,
            ROW_NUMBER() OVER (ORDER BY u.xp_achieved DESC, u.id) AS rank
        FROM "user" AS u
        LEFT JOIN "school" AS s
          ON s.id = u.school_id
        WHERE ${whereClause}
      ),
      LoggedInUserPosition AS (
        SELECT 
            rank AS logged_in_rank
        FROM RankedUsers
        WHERE id = $1
      ),
      SurroundingUsers AS (
        SELECT ru.*
        FROM RankedUsers ru
        CROSS JOIN LoggedInUserPosition lup
        WHERE ${surroundingWhereClause}
      )
      SELECT *
      FROM SurroundingUsers
      ORDER BY rank
    `;
    if(limit)query += ` OFFSET ${skip} LIMIT ${limit}`
    
    const result = await pool.query(query, qParams);
    if (result.rows.length === 0) return [];
    return result.rows;
  }
  
  static async listAllAdmins(params) {
    const offset = (params.page - 1) * params.limit;
    const query = `
      SELECT id, display_name AS name FROM "user"
      WHERE role = 'admin'
      LIMIT ${params.limit} OFFSET ${offset}
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  static async getCountByType(params) {
    const query = `
      SELECT COUNT(*) AS count
      FROM "user" u
      JOIN "role" r ON u.role_id = r.id
      WHERE u.is_active = true AND r.title = '${params.role}'
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    if (result.rows[0].count) return result.rows[0].count * 1;
    return 0;
  }

  static async getNameById(id) {
    const query = `
      SELECT display_name FROM "user"
      WHERE is_active = true AND "id" = '${id}'
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].display_name;
  }

  static async getAllUserCount() {
    const query = `
     SELECT COUNT(*) AS count FROM "user" WHERE is_active = true
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].count * 1;
  }

  static async getNewUserCount(params) {
    const { date, role } = params;
    const query = `
     SELECT COUNT(*) AS count 
     FROM "user" u 
     JOIN "role" r ON u.role_id = r.id 
     WHERE u.is_active = true 
     AND 
     r.title = '${role}' 
     AND 
     u.created_at >= '${date}'
    `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0].count * 1;
  }

  static async getFirstAndLastEntry() {
    const query = `SELECT 
      MIN(created_at) AS earliest_created_at, 
      MAX(created_at) AS latest_created_at
      FROM "user"`;
    const result = await pool.query(query);
    if (result.rows.length === 0) return null;
    return result.rows[0];
  }

  static async listUserNames() {
    const query = `SELECT
      id, CONCAT(first_name, ' ', last_name) AS name
      FROM
        "user";
      `;
    const result = await pool.query(query);
    if (result.rows.length === 0) return [];
    return result.rows;
  }

  // static async listUserNamesByRole(targetRole) {
  //   let query = `
  //     SELECT 
  //       u.id, 
  //       CONCAT(u.first_name, ' ', u.last_name) AS name
  //     FROM "user" u
  //     JOIN "role" r ON u.role_id = r.id
  //   `;

  //   if (targetRole) {
  //     query += ` WHERE r.title = $1`;
  //     const result = await pool.query(query, [targetRole]);
  //     return result.rows;
  //   }

  //   const result = await pool.query(query);
  //   return result.rows;
  // }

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

  static generateUserListingQuery(params) {
    const { page, limit } = params;
    let { name, isActive, role, fromDate, toDate } = params.filters;

    if (fromDate) {
      fromDate = new Date(fromDate);
      fromDate = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (toDate) {
      toDate = new Date(toDate);
      toDate = toDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    const offset = (page - 1) * limit;
    let baseQuery = `
      SELECT
        u.id,
        u.first_name,
        u.last_name,
        u.email,
        r.title AS "role",
        u.created_at,
        u.is_active,
        u.display_name,
        u.created_by,
        u.xp_achieved,
        CONCAT(creator.first_name, ' ', creator.last_name) AS created_by_name,
        u.subscription_buying_platform,
        us.status AS subscription_status,
        us.subscription_date AS subscription_start_date,
        us.expired_date AS subscription_expire_date,
        s.sub_title,
        s.plan_title
      FROM "user" u
      LEFT JOIN "role" r ON u.role_id = r.id
      LEFT JOIN "user" creator ON u.created_by = creator.id
      LEFT JOIN user_subscription us ON u.id = us.user_id 
      LEFT JOIN "subscription" s ON s.id = u.subscription_id
    `;
    const whereClauses = [];

    if (Array.isArray(name) && name.length > 0) {
      const nameConditions = name.map(
        (n) => `(u.first_name || ' ' || u.last_name) ILIKE '%${n}%'`,
      );
      whereClauses.push(`(${nameConditions.join(' OR ')})`);
    }
    if (Array.isArray(isActive) && isActive.length > 0) {
      const isActiveList = isActive
        .map((s) => (s ? 'true' : 'false'))
        .join(', ');
      whereClauses.push(`u.is_active IN (${isActiveList})`);
    }
    if (Array.isArray(role) && role.length > 0) {
      const roleList = role.map((r) => `'${r}'`).join(', ');
      whereClauses.push(`r.title IN (${roleList})`);
    }
    
    // if (targetRole) {
    //   whereClauses.push(`r.title = '${targetRole}'`);
    // }
    
    if (fromDate && toDate) {
      whereClauses.push(`u.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    } else if (fromDate) {
      whereClauses.push(`u.created_at >= '${fromDate}'`);
    } else if (toDate) {
      whereClauses.push(`u.created_at <= '${toDate}'`);
    }

    let countQuery = 'SELECT COUNT(*) AS total_row_count FROM "user" u LEFT JOIN "role" r ON u.role_id = r.id';
    if (whereClauses.length > 0) {
      const whereClause = ' WHERE ' + whereClauses.join(' AND ');
      baseQuery += whereClause;
      countQuery += whereClause;
    }

    const paginatedQuery = `${baseQuery} LIMIT ${limit} OFFSET ${offset};`;
    return { paginatedQuery, countQuery };
  }

  static async deductHearts({ userId }) {
    const query = `UPDATE "user" SET "heart" = "heart" - 1 WHERE id = ${userId}  AND is_premium = false
    AND free_trial_status != 'active';`;
    const result = await pool.query(query);
    return result.rows[0];
  }

  static async getBestFilterForUser(user) {
    const mainFilters = ['state', 'school', 'graduation_year', 'all'];
    // const dateFilters = ['date', 'month_to_date', 'year_to_date'];
    // const filters = [...dateFilters, 'all'];
    const filters = ['all'];

    if(user['graduation_year']) filters.push('graduation_year');
    if(user['state']) filters.push('state');
    if(user['school_id']) filters.push('school');

    let bestFilter = null;
    let bestRank = Infinity;

    for (const filter of filters) {
      const filterQuery = { [ mainFilters.includes(filter) ? 'main' : 'date' ]: filter }; // Apply individual filter
      const leaderboard = await this.getLeaderboardStats(user, filterQuery);
      
      // Find the user's rank in this filter
      const userRank = Number(leaderboard.find(row => row.id === user.id)?.rank || Infinity);

      if (userRank < bestRank) {
          bestRank = userRank;
          bestFilter = filter;
      }

    }
    return bestFilter;
  }

  static async  incrementCeCredits(userId, credits) {
    const query = `
        UPDATE public."user"
        SET ce_credits = ce_credits + $1,
            updated_at = $2
        WHERE id = $3
    `;
    const values = [credits, new Date(), userId];
    await pool.query(query, values);
  }


  static async  incrementCeCoins( userId, coins) {
      const query = `
          UPDATE public."user"
          SET ce_coins = ce_coins + $1,
              updated_at = $2
          WHERE id = $3
      `;
      const values = [coins, new Date(), userId];
      await pool.query(query, values);
  }

  /**
   * Fetches user IDs for CE submissions at specific time windows.
   * 
   * Retrieves user IDs for users whose current local time is either:
   * 1. Between 23:00 and 23:59 in their local timezone, or
   * 2. Exactly at 00:00 in their local timezone
   */
  static async fetchUsersForCeSubmissions ()  {
    const query = `
        SELECT id FROM "user"
        WHERE (
            EXTRACT(HOUR FROM CURRENT_TIMESTAMP AT TIME ZONE COALESCE(timezone, 'UTC')::text) = 23
            AND EXTRACT(MINUTE FROM CURRENT_TIMESTAMP AT TIME ZONE COALESCE(timezone, 'UTC')::text) >= 00
        )
        OR (
            EXTRACT(HOUR FROM CURRENT_TIMESTAMP AT TIME ZONE COALESCE(timezone, 'UTC')::text) = 0
            AND EXTRACT(MINUTE FROM CURRENT_TIMESTAMP AT TIME ZONE COALESCE(timezone, 'UTC')::text) = 0
        );
    `;

    const { rows } = await pool.query(query);
    return rows.map(row => row.id);
};

static async getUsersByIds (ids) {
  const query = `
    SELECT id, ce_credits, ce_coins
    FROM "user"
    WHERE id = ANY($1)
  `;
  const values = [ids];
  const result = await pool.query(query, values);
  return result.rows;
}

static async fetchAllByQuery({ fullQuery }) {
  const result = await pool.query(fullQuery);
  return result.rows;
}

static exportCsvQuery(params) {
    let { name, isActive, role, fromDate, toDate } = params.filters;

    if (fromDate) {
      fromDate = new Date(fromDate);
      fromDate = fromDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (toDate) {
      toDate = new Date(toDate);
      toDate = toDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    let baseQuery = `
      SELECT
        u.id,
        CONCAT(u.first_name, ' ', u.last_name) AS name,
        u.email,
        r.title AS "role",
        u.created_at,
        u.is_active,
        u.display_name,
        u.created_by,
        u.xp_achieved,
        CONCAT(creator.first_name, ' ', creator.last_name) AS created_by_name,
        u.subscription_buying_platform,
        us.status AS subscription_status,
        us.subscription_date AS subscription_start_date,
        us.expired_date AS subscription_expire_date,
        s.sub_title,
        s.plan_title
      FROM "user" u
      LEFT JOIN "role" r ON u.role_id = r.id
      LEFT JOIN "user" creator ON u.created_by = creator.id
      LEFT JOIN user_subscription us ON u.id = us.user_id 
      LEFT JOIN "subscription" s ON s.id = u.subscription_id
    `;
    const whereClauses = [];

    if (Array.isArray(name) && name.length > 0) {
      const nameConditions = name.map(
        (n) => `(u.first_name || ' ' || u.last_name) ILIKE '%${n}%'`,
      );
      whereClauses.push(`(${nameConditions.join(' OR ')})`);
    }
    if (Array.isArray(isActive) && isActive.length > 0) {
      const isActiveList = isActive
        .map((s) => (s ? 'true' : 'false'))
        .join(', ');
      whereClauses.push(`u.is_active IN (${isActiveList})`);
    }
    if (Array.isArray(role) && role.length > 0) {
      const roleList = role.map((r) => `'${r}'`).join(', ');
      whereClauses.push(`r.title IN (${roleList})`);
    }
    
    if (fromDate && toDate) {
      whereClauses.push(`u.created_at BETWEEN '${fromDate}' AND '${toDate}'`);
    } else if (fromDate) {
      whereClauses.push(`u.created_at >= '${fromDate}'`);
    } else if (toDate) {
      whereClauses.push(`u.created_at <= '${toDate}'`);
    }

    if (whereClauses.length > 0) {
      const whereClause = ' WHERE ' + whereClauses.join(' AND ');
      baseQuery += whereClause;
    }
    return { fullQuery: `${baseQuery};` };
  }

  static async updateJSONById(id, updates) {
    if (!updates || !Array.isArray(updates) || updates.length === 0) {
      throw new Error("Invalid updates array");
    }
  
    const sets = [];
    const params = [];
  
    updates.forEach((update, idx) => {
      const { column, nested, value } = update;
      const paramIndex = value === 'null' ? null : `$${params.length + 1}`;
  
      const jsonbSet = value === 'null'
        ? `'null'`
        : `${paramIndex}::jsonb`;
  
      sets.push(
        `${column} = jsonb_set(COALESCE(${column}, '{}'), '{${nested}}', ${jsonbSet}, true)`
      );
  
      if (value !== 'null') {
        params.push(JSON.stringify(value));
      }
    });
  
    const setClause = sets.join(', ');
    const query = `UPDATE "user" SET ${setClause} WHERE id = $${params.length + 1};`;
    params.push(id);
  
    const result = await pool.query(query, params);
    return result;
  }
  




}
module.exports = { UserDal };