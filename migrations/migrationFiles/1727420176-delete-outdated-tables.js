module.exports = { 
    up: `
    DROP TABLE IF EXISTS "option_response_summary",
                  "question_response_summary",
                  "question_metadata",
                  "question_answer"
    `,
    down: ``
}