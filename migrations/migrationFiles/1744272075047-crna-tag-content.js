module.exports = {

    up: `ALTER TABLE "crna_tag" 
        ADD COLUMN content JSONB;
    `,

    down: `ALTER TABLE "crna_tag" 
        DROP COLUMN content;
    `
}