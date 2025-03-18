const getDbQuestionAndMetadata = async (params) => {
    try {
        const { client } = params
        const query = `SELECT 
            q.title AS question_title,
            q.id AS question_id,
            q.code AS question_code,

            -- Extract Domain (First Value)
            COALESCE(SPLIT_PART(tr.tag_search_index, '-', 1), '') AS question_domain,

            -- Extract Category (Second Value)
            COALESCE(SPLIT_PART(tr.tag_search_index, '-', 2), '') AS question_category,

            -- Extract Topic (Third Value)
            COALESCE(SPLIT_PART(tr.tag_search_index, '-', 3), '') AS question_topic,

            COALESCE(q.reference, '') AS reference,
            COALESCE(q.hint, '') AS hint,
            COALESCE(q.rationale, '') AS rationale,

            -- Extract images from JSON field
            q.icon AS question_image,
            COALESCE(q.images_url->>'rationaleUrl', '') AS rationale_image,
            COALESCE(q.images_url->>'hintUrl', '') AS hint_image,
            COALESCE(q.images_url->>'referenceUrl', '') AS reference_image,

            -- Fetch correct options as an array
            COALESCE(json_agg(
                CASE 
                    WHEN qo.option_status = 'correct' THEN qo.option 
                END) FILTER (WHERE qo.option_status = 'correct'), '[]') AS "CorrectOptions",

            -- Fetch incorrect options as an array
            COALESCE(json_agg(
                CASE 
                    WHEN qo.option_status = 'incorrect' THEN qo.option 
                END) FILTER (WHERE qo.option_status = 'incorrect'), '[]') AS "WrongOptions"

            FROM tag q
            LEFT JOIN question_option qo ON q.id = qo.question_id
            LEFT JOIN tag_tag_rel tr ON q.id = tr.tag_id  -- Join to get tag_search_index

            WHERE q.type = 'question' 
            GROUP BY q.id, q.title, q.code, tr.tag_search_index, q.icon, q.images_url

            -- Sorting by domain, then category, then topic
            ORDER BY question_domain, question_category, question_topic;
        `
        const response = await client.query(query)
        return response.rows
    } catch (error) {
        console.log('error in getDbQuestionAndMetadata')
        console.log(error)
    }
}

module.exports = {getDbQuestionAndMetadata}

