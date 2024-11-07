const path = require('path')
const { readJSONFile } = require('../src/utils/common')
const abbreviationFilePath = path.join(
    __dirname,
    '../',
    'src/data/text/abbreviations.json'
)
require('../src/utils/logger');

const seedAbbreviations = async (obj) => {
    try {
        const { client, createdAt } = obj
        const abbreviations = readJSONFile(abbreviationFilePath, 'utf8');    
        const tagKeys = Object.keys(abbreviations)
        const tags = await getTagsWithTitles(client, tagKeys)
        await updateTagsAddAbbreaviation(client, tags, abbreviations)
        
    } catch (error) {
        console.log('Error in seed abbreviation ' + error)
    } 
}

const getTagsWithTitles = async (client, titles) => {
    try {
        const query = `select id, title, abbreviation FROM "tag"  where title = ANY($1::text[]) and abbreviation is null`
        const result = await client.query(query, [titles])
        return result.rows
    } catch (error) {
        console.log('Error fetching tags:', error);
    }
}

const updateTagsAddAbbreaviation = async (client, tags, abbreaviations) => {
    try {
        await Promise.all(tags.map(async (tag) => {
            const abbre = abbreaviations[tag.title]
            if(abbre !== (null || undefined) ) {
                const query = `update "tag" set abbreviation = '${abbre}' where id = ${tag.id}`;
                await client.query(query)
            }
        }))
    } catch (error) {
        console.log('error in update tags and abbreviation ' + error)
    }
}

module.exports = { seedAbbreviations }
