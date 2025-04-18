const fs = require('fs');
const csv = require('csv-parser');
const { parse } = require('json2csv');
const { Document, Packer, Paragraph, PageBreak, TextRun } = require('docx');
const path = require('path');
const { logger } = require('../logger');

// Function to sanitize file names (remove spaces, special characters)
function sanitizeFileName(name) {
    return name.replace(/\s+/g, '_').replace(/[\/\\:*?"<>|]/g, '');
}

// Function to read and parse CSV
async function readCSV(filePath) {
    return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => resolve(results))
            .on('error', (err) => reject(err));
    });
}

// Function to split CSV by Domain → Category → Topic and create JSON
async function splitCSVByDomainCategoryTopic(csvFilePath, outputFolder) {
    const csvData = await readCSV(csvFilePath);
    
    if (!csvData || csvData.length === 0) {
        logger.info("No data found in CSV.");
        return {};
    }

    const domainCategoryTopicGroups = {};
    csvData.forEach(row => {
        const domain = sanitizeFileName(row.question_domain || 'Unknown_Domain');
        const category = sanitizeFileName(row.question_category || 'Unknown_Category');
        const topic = sanitizeFileName(row.question_topic || 'Unknown_Topic');
        const key = `${domain}/${category}/${topic}`;

        if (!domainCategoryTopicGroups[key]) {
            domainCategoryTopicGroups[key] = [];
        }
        domainCategoryTopicGroups[key].push(row);
    });

    // Save each group as CSV
    for (const [key, questions] of Object.entries(domainCategoryTopicGroups)) {
        const folderPath = path.join(outputFolder, key);
        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true });
        }

        const sanitizedFileName = `${sanitizeFileName(key.replace(/\//g, '_'))}.csv`;
        const outputFilePath = path.join(folderPath, sanitizedFileName);
        const csvContent = parse(questions);
        fs.writeFileSync(outputFilePath, csvContent);
        logger.info(`CSV File Created: ${outputFilePath}`);
    }

    // Save full JSON file
    const jsonFilePath = path.join(outputFolder, 'db_all_questions_v1.json');
    fs.writeFileSync(jsonFilePath, JSON.stringify(domainCategoryTopicGroups, null, 2));
    logger.info(`JSON File Created: ${jsonFilePath}`);

    return domainCategoryTopicGroups;
}

// Function to create DOCX from CSV data
async function createDocFromCSV(domain, category, topic, questions, outputFolder) {
    if (!questions || questions.length === 0) {
        logger.info(`No questions for: ${domain} → ${category} → ${topic}`);
        return;
    }

    const folderPath = path.join(outputFolder, domain, category, topic);
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
    }

    let allParagraphs = [
        new Paragraph({
            children: [new TextRun({ text: `Domain: ${domain}`, bold: true, color: "FF0000", size: 32 })],
        }),
        new Paragraph({
            children: [new TextRun({ text: `Category: ${category}`, bold: true, color: "0000FF", size: 28 })],
        }),
        new Paragraph({
            children: [new TextRun({ text: `Topic: ${topic}`, bold: true, color: "008000", size: 24 })],
        }),
        new Paragraph("\n"), // Space after topic
    ];

    questions.forEach((q) => {
        allParagraphs.push(
            new Paragraph({
                children: [
                    new TextRun({ text: `Question: `, bold: true, size: 26 }),
                    new TextRun({ text: q.question_title, size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Question ID: `, bold: true, size: 26 }),
                    new TextRun({ text: q.question_id, size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Question Code: `, bold: true, size: 26 }),
                    new TextRun({ text: q.question_code, size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Reference: `, bold: true, size: 26 }),
                    new TextRun({ text: q.reference || "N/A", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Hint: `, bold: true, size: 26 }),
                    new TextRun({ text: q.hint || "N/A", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Rationale: `, bold: true, size: 26 }),
                    new TextRun({ text: q.rationale || "N/A", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Correct Options: `, bold: true, size: 26 }),
                    new TextRun({ text: q.CorrectOptions || "[]", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Wrong Options: `, bold: true, size: 26 }),
                    new TextRun({ text: q.WrongOptions || "[]", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Question Image URL: `, bold: true, size: 26 }),
                    new TextRun({ text: q.question_image || "N/A", size: 22 }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: `Rationale Image URL: `, bold: true, size: 26 }),
                    new TextRun({ text: q.rationale_image || "N/A", size: 22 }),
                ],
            }),
            
            new Paragraph(new PageBreak()), // Page break after topic
        );
    });

    const doc = new Document({
        sections: [{ properties: {}, children: allParagraphs }],
    });

    const sanitizedFileName = `${sanitizeFileName(domain)}_${sanitizeFileName(category)}_${sanitizeFileName(topic)}.docx`;
    const docFilePath = path.join(folderPath, sanitizedFileName);
    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(docFilePath, buffer);
    logger.info(`DOCX File Created: ${docFilePath}`);
}

// Main Execution
(async () => {
    const csvFilePath = path.join(__dirname, '../../../', 'src/data/text/db_questions_data.csv');
    const outputFolder = path.join(__dirname, '../../../', 'src/data/output_uat_data');

    if (!fs.existsSync(outputFolder)) {
        fs.mkdirSync(outputFolder, { recursive: true });
    }

    // Split CSV by Domain → Category → Topic and generate CSV & JSON files
    const domainCategoryTopicGroups = await splitCSVByDomainCategoryTopic(csvFilePath, outputFolder);

    // Generate DOCX for each Domain → Category → Topic
    for (const [key, questions] of Object.entries(domainCategoryTopicGroups)) {
        const [domain, category, topic] = key.split('/'); // Extract Domain, Category & Topic
        await createDocFromCSV(domain, category, topic, questions, outputFolder);
    }
})();

