const fs = require('fs');
const csv = require('csv-parser');
const { parse } = require('json2csv');
const { Document, Packer, Paragraph, PageBreak, TextRun } = require('docx');
const path = require('path');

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

// Function to split CSV by Domain → Category → Topic
async function splitCSVByDomainCategoryTopic(csvFilePath, outputFolder) {
    const csvData = await readCSV(csvFilePath);
    
    if (!csvData || csvData.length === 0) {
        console.log("No data found in CSV.");
        return {};
    }

    // Group questions by Domain → Category → Topic
    const domainCategoryTopicGroups = {};
    csvData.forEach(row => {
        const domain = sanitizeFileName(row.question_domain || 'Unknown_Domain');
        const category = sanitizeFileName(row.question_category || 'Unknown_Category');
        const topic = sanitizeFileName(row.question_topic || 'Unknown_Topic');
        const key = `${domain}/${category}/${topic}`; // Group by "Domain/Category/Topic"

        if (!domainCategoryTopicGroups[key]) {
            domainCategoryTopicGroups[key] = [];
        }
        domainCategoryTopicGroups[key].push(row);
    });

    // Save each domain-category-topic's questions to a separate CSV file
    for (const [key, questions] of Object.entries(domainCategoryTopicGroups)) {
        const folderPath = path.join(outputFolder, key);
        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true }); // Ensure directory exists
        }

        const sanitizedFileName = `${sanitizeFileName(key.replace(/\//g, '_'))}.csv`;
        const outputFilePath = path.join(folderPath, sanitizedFileName); // Fixed filename issues
        const csvContent = parse(questions);
        fs.writeFileSync(outputFilePath, csvContent);
        console.log(`CSV File Created: ${outputFilePath}`);
    }

    return domainCategoryTopicGroups;
}

// Function to create DOCX from CSV data
async function createDocFromCSV(domain, category, topic, questions, outputFolder) {
    if (!questions || questions.length === 0) {
        console.log(`No questions for: ${domain} → ${category} → ${topic}`);
        return;
    }

    const folderPath = path.join(outputFolder, domain, category, topic);
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true }); // Ensure directory exists
    }

    let allParagraphs = [
        new Paragraph({
            children: [new TextRun({ text: `Domain: ${domain}`, bold: true, color: "FF0000", size: 32 })], // Red
        }),
        new Paragraph({
            children: [new TextRun({ text: `Category: ${category}`, bold: true, color: "0000FF", size: 28 })], // Blue
        }),
        new Paragraph({
            children: [new TextRun({ text: `Topic: ${topic}`, bold: true, color: "008000", size: 24 })], // Green
        }),
        new Paragraph("\n"), // Add space after topic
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
            new Paragraph(new PageBreak()), // Add page break after topic
        );
    });

    // Initialize `doc` before using it
    const doc = new Document({
        sections: [{ properties: {}, children: allParagraphs }],
    });

    const sanitizedFileName = `${sanitizeFileName(domain)}_${sanitizeFileName(category)}_${sanitizeFileName(topic)}.docx`;
    const docFilePath = path.join(folderPath, sanitizedFileName);
    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(docFilePath, buffer);
    console.log(`DOCX File Created: ${docFilePath}`);
}

// Main Execution
(async () => {
    const csvFilePath = '/Users/tk-lpt-1033/Desktop/ollivate/ollivate BE/ollivate-api/src/data/text/db_questions_data.csv';  // Update with actual path
    const outputFolder = '/Users/tk-lpt-1033/Desktop/ollivate/ollivate BE/ollivate-api/src/data/output_parts'; // Folder for CSV & DOCX files

    if (!fs.existsSync(outputFolder)) {
        fs.mkdirSync(outputFolder, { recursive: true });
    }

    // Split CSV by Domain → Category → Topic and generate CSV files
    const domainCategoryTopicGroups = await splitCSVByDomainCategoryTopic(csvFilePath, outputFolder);

    // Generate DOCX for each Domain → Category → Topic
    for (const [key, questions] of Object.entries(domainCategoryTopicGroups)) {
        const [domain, category, topic] = key.split('/'); // Extract Domain, Category & Topic
        await createDocFromCSV(domain, category, topic, questions, outputFolder);
    }
})();
