const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const { Document, Packer, Paragraph } = require("docx");
const { logger } = require('../logger');

// Function to extract text from a PDF file
async function extractTextFromPDF(pdfFilePath) {
    try {
        const buffer = fs.readFileSync(pdfFilePath);
        const data = await pdfParse(buffer);
        return data.text;
    } catch (error) {
        logger.info(`Error reading PDF file: ${pdfFilePath}`, error);
        return "";
    }
}

// Function to create a DOCX file from text
async function createDocxFromText(text, outputDocxPath) {
    const paragraphs = text.split("\n").map(line => new Paragraph(line));

    const doc = new Document({
        creator: "Ollivate API",
        title: "Converted PDF",
        description: "This document is automatically converted from a PDF to a Word file.",
        sections: [{ properties: {}, children: paragraphs }]
    });
    

    const buffer = await Packer.toBuffer(doc);
    fs.writeFileSync(outputDocxPath, buffer);
    logger.info(`DOCX file created: ${outputDocxPath}`);
}

// Function to convert a PDF to DOCX
async function convertPdfToDocx(inputFolder, outputFolder) {
    if (!fs.existsSync(outputFolder)) {
        fs.mkdirSync(outputFolder, { recursive: true });
    }
    const files = fs.readdirSync(inputFolder).filter(file => file.endsWith(".pdf"));
    for (const file of files) {
        const pdfFilePath = path.join(inputFolder, file);
        const docxFilePath = path.join(outputFolder, file.replace(".pdf", ".docx"));
        const extractedText = await extractTextFromPDF(pdfFilePath);
        await createDocxFromText(extractedText, docxFilePath);
    }
}

// Run the function
const inputFolder = path.resolve(__dirname, "../../../src/data/srna/pdf/preExam"); // Update with your file path
const outputFolder = path.resolve(__dirname, "../../../src/data/srna/docx/preExam");


(async () => await convertPdfToDocx(inputFolder, outputFolder))();