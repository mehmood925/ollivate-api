const pool = require('../utils/database');
const RedisCache = require('../../src/utils/cache');
const { CONSTANTS } = require('../../src/constant/constant');
const ERROR_CODES = require('../../src/constant/error-messages');
const { logger } = require('../../src/utils/logger');
const { TagDal } = require('../../src/dal/tag');

class ExamDal {
  //This is for creating exam
  static async createExamWithTags(data, user) {
    const { starred, notes, tags } = data;
    const user_id = user.id;

    try {
      // Step 1: Add starred tags if selected
      const modifiedTags = await this.addStarredTags(tags, starred, user_id);

      // Step 2: Add notes tags if selected
      await this.addNotesTags(modifiedTags, notes, user_id);

      // Step 3: Start transaction to insert exam and tags
      await pool.query('BEGIN');

      // Insert the exam into the database
      const examId = await this.insertExam(data, user_id);

      // Step 4: Insert tags into exam_tag table using batch insert
      await this.insertExamTags(examId, modifiedTags);

      // Step 5
      const tagTypes = this.groupTagsByAttributes(modifiedTags);
      const userPriortizeQuestions = await this.examQuestionsQuery(
        tagTypes,
        data.question_count,
        user_id,
      );
      await this.saveExamQuestions({
        questions: userPriortizeQuestions,
        examId,
        userId: user_id,
      });
      // Commit the transaction
      await pool.query('COMMIT');

      return { examId }; // Return the exam ID or any other relevant data
    } catch (error) {
      await pool.query('ROLLBACK'); // Rollback in case of an error
      throw error;
    }
  }

  static async addStarredTags(tags, starred, user_id) {
    if (!starred) return tags;

    const starredQuery = `
        SELECT t.id AS tag_id
        FROM public.user_starred us
        JOIN public.tag t ON us.tag_id = t.id
        WHERE us.user_id = $1;
    `;
    const starredResult = await pool.query(starredQuery, [user_id]);

    return starredResult.rows.length > 0
      ? [
          ...tags,
          ...starredResult.rows.map((row) => ({ tag_id: row.tag_id, starred })),
        ]
      : tags;
  }

  static async addNotesTags(tags, notes, user_id) {
    if (!notes) return tags;

    const notesQuery = `
        SELECT t.id AS tag_id
        FROM public.user_note un
        JOIN public.tag t ON un.tag_id = t.id
        WHERE un.user_id = $1;
    `;
    const notesResult = await pool.query(notesQuery, [user_id]);

    return notesResult.rows.length > 0
      ? [
          ...tags,
          ...notesResult.rows.map((row) => ({ tag_id: row.tag_id, notes })),
        ]
      : tags;
  }

  static async insertExam(data, user_id) {
    const examQuery = `
        INSERT INTO public.exam (
            name,
            is_game_mode,
            question_count,
            starred,
            notes,
            user_id
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id;
    `;
    const examValues = [
      data.name,
      data.is_game_mode,
      data.question_count,
      data.starred || false,
      data.notes || false,
      user_id,
    ];
    const examResult = await pool.query(examQuery, examValues);
    return examResult.rows[0].id;
  }

  static async insertExamTags(examId, tags) {
    if (tags.length === 0) return;

    const examTagQuery = `
        INSERT INTO public.exam_tag (exam_id, tag_id)
        VALUES ${tags.map((_, i) => `($1, $${i + 2})`).join(', ')}
        ON CONFLICT (exam_id, tag_id) DO NOTHING;
    `;
    const tagValues = tags.flatMap((tag) => tag.tag_id);
    await pool.query(examTagQuery, [examId, ...tagValues]);
  }

  static groupTagsByAttributes(data) {
    const groupedTags = data.reduce(
      (tagGroups, { tag_id, tag_type, starred, notes }) => {
        const getKey = () => {
          if (starred) return 'starred';
          if (notes) return 'notes';
          return tag_type;
        };

        const key = getKey();
        if (!tagGroups[key]) {
          tagGroups[key] = [];
        }
        tagGroups[key].push(tag_id);

        return tagGroups;
      },
      {},
    );

    // Remove empty groups to keep the output clean
    return Object.fromEntries(
      Object.entries(groupedTags).filter(([_, tagIds]) => tagIds.length > 0),
    );
  }

  static async examQuestionsQuery(types, limit, user_id) {
    try {
      // Construct SQL query
      const query = `SELECT DISTINCT ON (uqb.question_id)
	uqb.*
FROM 
    public.tag_tag_rel q
JOIN 
    public.user_questions_backlog uqb 
    ON q.id = uqb.question_id -- Join on question_id
WHERE 
    q.parent_id IN (
        SELECT 
            l.id -- IDs of lessons
        FROM 
            public.tag_tag_rel l
        WHERE 
            l.parent_id IN (
                SELECT 
                    c.id -- IDs of levels
                FROM 
                    public.tag_tag_rel c
                WHERE 
                    c.parent_id IN (
                        SELECT 
                            t.id -- IDs of topics
                        FROM 
                            public.tag_tag_rel t
                        WHERE 
                            t.parent_id IN ( -- Filter for parent categories
                                SELECT c.id
                                FROM public.tag_tag_rel c
                                WHERE c.type = 'category' 
                                  AND c.parent_id = ANY($1) -- Domain parent
                                  AND c.id = ANY($2) -- Specific categories
                            )
                            AND t.id = ANY($3) -- Specific topics
                        )
                )
    )
AND uqb.user_id = $5 
ORDER BY 
    uqb.question_id, RANDOM() 
    Limit $4;
`;

      // Format arrays properly for SQL query parameters
      const formattedDomainArray = types.domain;
      const formattedCategoriesArray = types.category;
      const formattedTopicsArray = types.topic;

      // Execute query
      const backlogQuestions = await pool.query(query, [
        formattedDomainArray,
        formattedCategoriesArray,
        formattedTopicsArray,
        limit,
        user_id,
      ]);

      // Extract question IDs
      const dataIds = backlogQuestions.rows.map((item) => item.question_id);

      // Prioritize questions based on specific criteria
      const questionsAfterPriority = this.prioritizeQuestions(
        dataIds,
        types.starred,
        types.notes,
        limit,
      );

      return questionsAfterPriority;
    } catch (error) {
      console.error('ERROR:', error);
      throw error; // rethrow to be handled at a higher level
    }
  }

  static async saveExamQuestions(data) {
    const { questions, examId, userId } = data;
    const pong = await RedisCache.ping();
    logger.info(
      `API >> Exam Questions >> userId: ${userId}, examId: ${examId}, ===========================================`,
    );
    logger.info(
      `API >> Exam Questions >> userId: ${userId}, examId: ${examId}, pong: ${pong}`,
    );
    if (!pong) {
      throw new CustomError(ERROR_CODES.REDIS_CONNECTION_ERROR);
    }
    let cacheQuestions = await RedisCache.get(
      CONSTANTS.EXAM,
      `${userId}:${examId}`,
    );
    if (!cacheQuestions) {
      logger.info(
        `API >> Exa, Questions >> userId: ${userId}, exam: ${examId}, cache questions not found in cache`,
      );

      const redisData = {
        totalQuestions: questions.length,
        answeredQuestions: 0,
        progress: 0,
        questions: questions.map((question) => ({ question_id: question })),
      };

      RedisCache.set(CONSTANTS.EXAM, `${userId}:${examId}`, redisData);
      logger.info(
        `API >> List Questions >> userId: ${userId}, examId: ${examId}, cache questions saved in cache`,
      );

      // Save data to the `user_tag_progress` table in the database
      await this.insertUserProgress(userId, examId, redisData);
    }
  }

  static async insertUserProgress(userId, examId, redisData) {
    try {
      const userTagProgressQuery = `
        INSERT INTO public.user_tag_progress (
            user_id,
            key,
            entity_id,
            data
        )
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `;
      const userTagProgressValues = [
        userId,
        CONSTANTS.EXAM,
        examId,
        JSON.stringify(redisData),
      ];
      await pool.query(userTagProgressQuery, userTagProgressValues);
    } catch (error) {
      logger.error(
        `API >> Exam Questions >> userId: ${userId}, examId: ${examId}, error saving data in user_tag_progress table: ${error.message}`,
      );
      throw error;
    }
  }
  

  /**
   * Prioritizes question IDs based on different categories (data, starred, notes) while ensuring no duplicates.
   * The priority is given to the `dataIds` first, followed by `starredIds`, and finally `notesIds`.
   * If there is remaining space after filling the prioritized categories, the method will fill it with the leftover items from each category.
   * The `starredIds` and `notesIds` are randomized before being added to the result, but `dataIds` remain in the original order as it's already get random IDS from query.
   *
   * @param {Array<number>} dataIds - The list of question IDs that are considered the base data set.
   * @param {Array<number>} starredIds - The list of question IDs that are marked as starred and should be given higher priority.
   * @param {Array<number>} notesIds - The list of question IDs that are associated with notes and should be added with lower priority.
   * @param {number} limit - The maximum number of question IDs to return.
   * @returns {Array<number>} - The prioritized list of question IDs, ensuring no duplicates and respecting the specified `limit`.
   */

  static prioritizeQuestions(dataIds, starredIds, notesIds, limit) {
    const result = [];

    // Initialize a Set to track the question IDs that have already been added to the result
    const seenIds = new Set();

    /**
     * Adds unique items from the source array to a result array, ensuring no duplicates and respecting the limit.
     * If the source array is invalid (undefined or null), it returns an empty array.
     *
     * @param {Array<number>|undefined|null} sourceArray - The array of IDs to add.
     * @param {number} count - The number of unique items to add from the source array.
     * @returns {Array<number>} - The array of unique items added to the result.
     */
    const addUniqueItems = (sourceArray, count) => {
      if (!Array.isArray(sourceArray)) {
        return [];
      }
      const uniqueItems = [];

      for (const id of sourceArray) {
        if (!seenIds.has(id) && uniqueItems.length < count) {
          uniqueItems.push(id);
          seenIds.add(id);
        }
      }
      return uniqueItems;
    };

    /**
     * Shuffles an array in place using the Fisher-Yates (Knuth) shuffle algorithm.
     * This algorithm ensures that each element has an equal probability of being placed at any index.
     *
     * @param {Array} array - The array to shuffle.
     * @returns {Array} - The shuffled array (in place).
     */
    const shuffleArray = (array) => {
      if (array?.length > 0) {
        for (let i = array.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));

          // Swap the elements at indices i and j
          [array[i], array[j]] = [array[j], array[i]];
        }

        return array; // Return the shuffled array (optional, since the array is modified in place)
      }
      return [];
    };

    // Calculate the number of items to allocate to each category based on percentages
    const dataLimit = Math.floor(limit * 0.5); // 50% of the limit for `dataIds`
    const starredLimit = Math.floor(limit * 0.25); // 25% of the limit for `starredIds`
    const notesLimit = limit - dataLimit - starredLimit; // Remaining 25% for `notesIds`

    // Step 1: Shuffle the `starredIds` and `notesIds` to randomize their order, but keep `dataIds` intact
    shuffleArray(starredIds); // Shuffle `starredIds` to randomize
    shuffleArray(notesIds); // Shuffle `notesIds` to randomize

    // Add items from each category according to the calculated limits
    result.push(...addUniqueItems(dataIds, dataLimit)); // Add `dataIds` first, up to the calculated limit
    result.push(...addUniqueItems(starredIds, starredLimit)); // Add `starredIds` next
    result.push(...addUniqueItems(notesIds, notesLimit)); // Add `notesIds` last

    // Step 2: After the initial fill, check for remaining space and fill it with leftover items
    let remainingSpace = limit - result.length; // Calculate how many more items we can add

    if (remainingSpace > 0) {
      // If there's still space, fill it with the remaining `dataIds`
      result.push(...addUniqueItems(dataIds, remainingSpace));
      remainingSpace = limit - result.length; // Recalculate remaining space after adding `dataIds`
    }

    if (remainingSpace > 0) {
      // If space is still left, fill it with the remaining `starredIds`
      result.push(...addUniqueItems(starredIds, remainingSpace));
      remainingSpace = limit - result.length; // Recalculate remaining space after adding `starredIds`
    }

    if (remainingSpace > 0) {
      // If there's still remaining space, fill it with the remaining `notesIds`
      result.push(...addUniqueItems(notesIds, remainingSpace));
    }

    // Step 3: Ensure the result doesn't exceed the limit and return the final prioritized list
    return result.slice(0, limit); // Return only up to the specified `limit`
  }

  //THis is for retrieving exams with tags filters and etc
  static async getExams(filters) {
    try {
      let { examQuery, filterValues } = this.buildBaseRxamQuery(filters);

      // Execute the main query with filters (if any)
      const result = await pool.query(examQuery, filterValues);
      const totalResults = result.rowCount;
      const totalPages = Math.ceil(result.rows[0].total / filters.pageSize);
      const exams = result.rows.map((row) => {
        const { total, ...examData } = row; // Destructure to remove `total`
        return examData;
      });

      return {
        currentPage: filters.page || 1,
        pageSize: filters.pageSize || 10,
        totalResults: totalResults,
        totalCount: result.rows[0].total || 0,
        totalPages: totalPages,
        exams,
      };
    } catch (error) {
      console.error('Error retrieving exams:', error);
      throw error;
    }
  }
  /**
   * Builds a SQL query to fetch paginated exam results with associated tags, filtered by user-provided criteria.
   * The query includes a total count of filtered exams for pagination purposes.
   *
   * ### Key Features:
   * 1. **Tag Aggregation**: Groups tags associated with each exam into a JSONB object, categorized by tag type.
   * 2. **Dynamic Filtering**: Applies filters dynamically based on user input (e.g., exam name, game mode, tag).
   * 3. **Pagination**: Supports pagination using `LIMIT` and `OFFSET` to fetch a subset of results.
   * 4. **Total Count**: Includes the total count of filtered exams in the result set for pagination metadata.
   *
   * ### Parameters:
   * - `filters` (Object): An object containing filtering and pagination options.
   *   - `user_id` (number): The ID of the user to filter exams by.
   *   - `name` (string, optional): A partial match filter for exam names (case-insensitive).
   *   - `is_game_mode` (boolean, optional): Filters exams by game mode (true/false).
   *   - `tag` (string, optional): A partial match filter for tag titles (case-insensitive).
   *   - `page` (number, optional): The page number for pagination (default: 1).
   *   - `pageSize` (number, optional): The number of results per page (default: 20).
   *
   * ### Returns:
   * - `Object`: An object containing:
   *   - `examQuery` (string): The constructed SQL query.
   *   - `filterValues` (Array): An array of parameterized values for the query.
   *
   * ### Query Structure:
   * 1. **CTEs (Common Table Expressions)**:
   *    - `tag_groups`: Aggregates tags for each exam into a JSONB array.
   *    - `tag_types`: Extracts tag types and builds a JSONB object for each tag.
   *    - `filtered_exams`: Filters exams based on user-provided criteria and aggregates tags by type.
   *    - `total_count`: Calculates the total number of filtered exams.
   * 2. **Main Query**:
   *    - Fetches paginated exam results with aggregated tags.
   *    - Includes the total count of filtered exams as a column in each row.
   *
   * ### Notes:
   * - The `total` column in the result set represents the total count of filtered exams, which is the same for all rows.
   * - Pagination is applied after filtering and aggregation.
   */

  static buildBaseRxamQuery(filters) {
    let examQuery = `
      WITH tag_groups AS (
        SELECT 
          et.exam_id,
          jsonb_agg(
            jsonb_build_object(
              'tag_id', t.id,
              'title', COALESCE(t.title, 'Unknown'),
              'type', t.type
            )
          ) AS all_tags
        FROM public.exam_tag et
        LEFT JOIN public.tag t ON et.tag_id = t.id
        GROUP BY et.exam_id
      ),
      tag_types AS (
        SELECT
          exam_id,
          tag->>'type' AS tag_type,
          jsonb_build_object('tag_id', (tag->>'tag_id')::int, 'title', tag->>'title') AS tag_info
        FROM tag_groups,
        LATERAL jsonb_array_elements(all_tags) AS tag
      ),
      filtered_exams AS (
        SELECT 
          e.id,
          e.name,
          e.is_game_mode,
          e.question_count,
          e.starred,
          e.notes,
          e.user_id,
          e.created_at,
          jsonb_object_agg(tag_type, tag_info_array) AS tag_groups
        FROM public.exam e
        LEFT JOIN (
          SELECT 
            tt.exam_id,
            tt.tag_type,
            jsonb_agg(tt.tag_info) AS tag_info_array
          FROM tag_types tt
          GROUP BY tt.exam_id, tt.tag_type
        ) AS tag_info_grouped ON e.id = tag_info_grouped.exam_id
        WHERE e.user_id = $1
    `;

    const filterValues = [filters.user_id];

    if (filters.name) {
      examQuery += ` AND e.name ILIKE $${filterValues.length + 1}`;
      filterValues.push(`%${filters.name}%`);
    }

    if (filters.is_game_mode !== null) {
      examQuery += ` AND e.is_game_mode = $${filterValues.length + 1}`;
      filterValues.push(filters.is_game_mode); // true or false
    }

    if (filters.tag) {
      examQuery += ` AND t.title ILIKE $${filterValues.length + 1}`;
      filterValues.push(`%${filters.tag}%`);
    }

    examQuery += `
      GROUP BY e.id, e.name, e.is_game_mode, e.question_count, 
        e.starred, e.notes, e.user_id, e.created_at
    ),
    total_count AS (
      SELECT COUNT(*) AS total FROM filtered_exams
    )
    SELECT 
      fe.*,
      (SELECT total FROM total_count) AS total
    FROM filtered_exams fe
    `;

    if (filters.sortOrder) {
      const sortOrder = filters.sortOrder.toUpperCase();
      examQuery += ` ORDER BY fe.created_at ${sortOrder}`; // Sort by created_at column
    }

    // Apply pagination (LIMIT and OFFSET) after the total count is calculated
    if (filters.pageSize && filters.page) {
      const offset = (filters.page - 1) * filters.pageSize;
      examQuery += ` LIMIT $${filterValues.length + 1} OFFSET $${filterValues.length + 2}`;
      filterValues.push(filters.pageSize, offset);
    }

    return { examQuery, filterValues };
  }

  static applyFilters(query, filterValues, { name, is_game_mode, tag }) {
    let filteredQuery = query;
    let whereClauseAdded = false;

    //  function to add filters properly
    const addFilter = (condition, value) => {
      if (!whereClauseAdded) {
        filteredQuery += ` WHERE ${condition}`;
        whereClauseAdded = true;
      } else {
        filteredQuery += ` AND ${condition}`;
      }
      filterValues.push(value);
    };

    // Filter by Exam Name (partial match)
    if (name) {
      addFilter('e.name ILIKE $' + (filterValues.length + 1), `%${name}%`);
    }

    // Filter by Game Mode
    if (is_game_mode !== undefined) {
      addFilter('e.is_game_mode = $' + (filterValues.length + 1), is_game_mode);
    }

    // Filter by Tags (e.g., category, domain, topic)
    if (tag) {
      addFilter('t.title ILIKE $' + (filterValues.length + 1), `%${tag}%`);
    }

    return filteredQuery;
  }

  //THis is the user exam  retrieving exam by
  static async getExamById(examId, userId) {
    try {
      // Build the base query for fetching exam details with tags
      const examQuery = this.buildExamByIdQuery();

      // Execute the query with examId and userId as parameters
      const result = await pool.query(examQuery, [examId, userId]);

      // If no exam is found, return an empty array
      if (result.rows.length === 0) {
        return [];
      }

      // Return the first row (exam data with tags)
      return result.rows[0];
    } catch (error) {
      throw new Error(`Error retrieving exam: ${error.message}`);
    }
  }

  //  function to build the query for fetching exam details with tags
  static buildExamByIdQuery() {
    return `
        WITH tag_groups AS (
            SELECT 
                et.exam_id,
                jsonb_agg(
                    jsonb_build_object(
                        'tag_id', t.id,            -- Include tag_id
                        'title', COALESCE(t.title, 'Unknown'),  -- Replace NULL title with 'Unknown'
                        'type', t.type             -- Include the actual type from the tag
                    )
                ) AS all_tags
            FROM public.exam_tag et
            LEFT JOIN public.tag t ON et.tag_id = t.id
            WHERE et.exam_id = $1  -- Filter by specific exam_id
            GROUP BY et.exam_id
        ),
        tag_types AS (
            SELECT
                exam_id,
                tag->>'type' AS tag_type,
                jsonb_build_object('tag_id', (tag->>'tag_id')::int, 'title', tag->>'title') AS tag_info
            FROM tag_groups,
            LATERAL jsonb_array_elements(all_tags) AS tag
        )
        SELECT 
            e.id,
            e.name,
            e.is_game_mode,
            e.question_count,
            e.starred,
            e.notes,
            e.user_id,
            e.created_at,
            -- Aggregating tags by type (domain, category, topic, etc.)
            jsonb_object_agg(tag_type, tag_info_array) AS tag_groups
        FROM public.exam e
        LEFT JOIN (
            SELECT 
                tt.exam_id,
                tt.tag_type,
                jsonb_agg(tt.tag_info) AS tag_info_array
            FROM tag_types tt
            GROUP BY tt.exam_id, tt.tag_type
        ) AS tag_info_grouped ON e.id = tag_info_grouped.exam_id
        WHERE e.id = $1 AND e.user_id = $2  -- Filter by exam_id and user_id
        GROUP BY 
            e.id, e.name, e.is_game_mode, e.question_count, 
            e.starred, e.notes, e.user_id, e.created_at;
    `;
  }

  //This is for deleting the exam
  static async deleteExam(examId, userId) {
    try {
      // Step 1: Check if the exam exists
      const exam = await this.getExamByIdForDelete(examId);

      if (!exam) {
        throw new Error(`Exam with ID ${examId} does not exist.`);
      }

      // Step 2: Verify that the user is authorized to delete the exam
      this.verifyExamOwnership(exam, userId);

      // Step 3: Delete the exam
      await this.performExamDeletion(examId);

      return {
        success: true,
        message: `Exam with ID ${examId} deleted successfully.`,
      };
    } catch (error) {
      throw new Error(`Failed to delete exam: ${error.message}`);
    }
  }

  //  function to fetch an exam by ID
  static async getExamByIdForDelete(examId) {
    const checkExamQuery = 'SELECT * FROM "exam" WHERE id = $1';
    const checkExamResult = await pool.query(checkExamQuery, [examId]);
    return checkExamResult.rows[0]; // Return the first row (exam data) or undefined if not found
  }

  //  function to verify exam ownership
  static verifyExamOwnership(exam, userId) {
    if (exam.user_id !== userId) {
      throw new Error('You are not authorized to delete this exam.');
    }
  }

  //  function to perform the exam deletion
  static async performExamDeletion(examId) {
    const deleteExamQuery = 'DELETE FROM "exam" WHERE id = $1';
    await pool.query(deleteExamQuery, [examId]);
  }
}

module.exports = { ExamDal };
