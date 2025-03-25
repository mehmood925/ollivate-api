const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const { Document, Packer, Paragraph, TextRun } = require("docx");

// Function to extract text from a PDF file
async function extractTextFromPDF(pdfFilePath) {
    try {
        const buffer = fs.readFileSync(pdfFilePath);
        const data = await pdfParse(buffer);
        return data.text;
    } catch (error) {
        console.error(`❌ Error reading PDF file: ${pdfFilePath}`, error);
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
    console.log(`✅ DOCX file created: ${outputDocxPath}`);
}

// Function to convert a PDF to DOCX
async function convertPdfToDocx(pdfFilePath, outputDocxPath) {
    console.log(`🔄 Processing: ${pdfFilePath}`);
    const extractedText = await extractTextFromPDF(pdfFilePath);
    await createDocxFromText(extractedText, outputDocxPath);
}

// Run the function
const pdfFilePath = path.resolve(__dirname, "../../../src/data/pdf/NCE_Exam_1.pdf"); // Update with your file path
const docxFilePath = path.join(__dirname, "../../../src/data/docx/NCE_Exam_1.docx");


(async () => await convertPdfToDocx(pdfFilePath, docxFilePath))();