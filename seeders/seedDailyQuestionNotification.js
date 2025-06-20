const moment = require('moment-timezone');

const seedDailyQuestionNotification = async ({ client }) => {
    try {
        const { rows: users } = await client.query(`
            SELECT u.id, COALESCE(u.timezone, 'UTC') AS timezone
            FROM public."user" u
            LEFT JOIN user_question_notification n ON u.id = n.user_id
            WHERE n.user_id IS NULL
            AND u.role_id IN (2, 3)
        `);

        if (users.length === 0) {
            console.log('No users to seed.');
            return;
        }

        const timezoneGroups = {};
        users.forEach(user => {
            const tz = user.timezone;
            if (!timezoneGroups[tz]) timezoneGroups[tz] = [];
            timezoneGroups[tz].push(user.id);
        });

        for (const [timezone, userIds] of Object.entries(timezoneGroups)) {
            const today = moment().tz(timezone).format('YYYY-MM-DD');
            const nextNotificationTime = moment()
                .tz(timezone)
                .add(1, 'day')
                .set({ hour: 9, minute: 0, second: 0, millisecond: 0 })
                .utc()
                .format('YYYY-MM-DD HH:mm:ss');

            const values = userIds.map((id, idx) =>
                `($${idx * 3 + 1}, $${idx * 3 + 2}, $${idx * 3 + 3}, NOW(), NOW())`
            ).join(',');

            const queryParams = userIds.flatMap(id => [id, today, nextNotificationTime]);

            const insertQuery = `
                INSERT INTO user_question_notification 
                (user_id, last_notification_date, next_notification_time, created_at, updated_at)
                VALUES ${values}
            `;

            await client.query(insertQuery, queryParams);
        }
        console.log('Daily Question notifications seeded successfully.');

    } catch (error) {
        console.error('Error seeding daily notifications:', error);
    }
};

module.exports = { seedDailyQuestionNotification };
