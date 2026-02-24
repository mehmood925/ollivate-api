const { logger } = require('../src/utils/logger');

async function seedFeedbackLevels(params) {
    const { client } = params;
    await client.connect();
    try {
        
        await client.query('BEGIN'); 
        // Get all topics
        const topicsRes = await client.query(`
        SELECT id, title, total_no_of_questions FROM crna_tag WHERE type = 'topic'
        `);
        const topics = topicsRes.rows;

        logger.info(`Found ${topics.length} topics.`);

        for (const topic of topics) {
        const topicTitle = topic.title.trim();
        const feedbackLevelTitle = `Feedback Level:${topicTitle}`;
        const feedbackLessonTitle = `Feedback Lesson:${topicTitle}`;
        const totalQuestions = 12; // static 12 questions for evaluation
        
         // Check if feedback level already exists
        const levelCheck = await client.query(
            `SELECT id FROM crna_tag WHERE title = $1 AND type = 'level'`,
            [feedbackLevelTitle]
        );

        let levelId;
        if (levelCheck.rowCount === 0) {
            // Create feedback level
            const levelRes = await client.query(
                `INSERT INTO crna_tag (title, type, total_no_of_questions, status, linked_xp, created_at, updated_at)
                VALUES ($1, 'level', $2, 'active', 0, NOW(), NOW()) RETURNING id`,
                [feedbackLevelTitle, totalQuestions]
            );
            levelId = levelRes.rows[0].id;

            // Relate level to topic
            await client.query(
                `INSERT INTO crna_tag_tag_rel (tag_id, parent_id, tag_search_index, type, created_at, updated_at)
                VALUES ($1, $2, $3, 'level', NOW(), NOW())`,
                [
                levelId,
                topic.id,
                `${topicTitle}-${feedbackLevelTitle}`
                ]
            );
        } else {
            levelId = levelCheck.rows[0].id;
            logger.info(`Feedback level "${feedbackLevelTitle}" already exists for topic "${topicTitle}".`);
        }

        // Check if feedback lesson already exists
        const lessonCheck = await client.query(
            `SELECT id FROM crna_tag WHERE title = $1 AND type = 'feedback-lesson'`,
            [feedbackLessonTitle]
        );

        if (lessonCheck.rowCount === 0) { 
            // Create feedback lesson
            const lessonRes = await client.query(
                `INSERT INTO crna_tag (title, type, total_no_of_questions, status, linked_xp, created_at, updated_at)
                VALUES ($1, 'feedback-lesson', $2, 'active', 0, NOW(), NOW()) RETURNING id`,
                [feedbackLessonTitle, totalQuestions]
            );
            const lessonId = lessonRes.rows[0].id;
            // Relate lesson to level
            await client.query(
                `INSERT INTO crna_tag_tag_rel (tag_id, parent_id, tag_search_index, type, created_at, updated_at)
                VALUES ($1, $2, $3, 'feedback-lesson', NOW(), NOW())`,
                [
                lessonId,
                levelId,
                `${topicTitle}-${feedbackLevelTitle}-${feedbackLessonTitle}`
                ]
            );
            logger.info(`✅ Created feedback lesson "${feedbackLessonTitle}" under level "${feedbackLevelTitle}".`);
        } else {
            logger.info(`Feedback lesson "${feedbackLessonTitle}" already exists under level "${feedbackLevelTitle}".`);
        }

    }

    await client.query('COMMIT');
    logger.info('Transaction committed. All feedback levels and lessons added.');
    } catch (err) {
        await client.query('ROLLBACK');
        logger.info(`❌ Transaction rolled back due to error:  ${err.message}`);
    }
}
  
module.exports = {seedFeedbackLevels}