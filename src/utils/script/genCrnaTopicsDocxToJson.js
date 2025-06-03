const fs = require("fs");
const path = require("path");
const mammoth = require("mammoth");
const { logger } = require('../logger');


// Function to extract text from a DOCX file
async function extractTextFromDocx(docxFilePath) {
    try {
        const buffer = fs.readFileSync(docxFilePath);
        const { value } = await mammoth.extractRawText({ buffer });
        return value;
    } catch (error) {
        logger.info(`Error reading DOCX file: ${docxFilePath}`, error);
        return "";
    }
}

function regaxExpToRemoveChar ()  {
    return /(^[-"\s]+|[-"\s]+$)/g
}

function parseTextToJSON(text) {
    const lines = text.split("\n").map(line => line.trim()).filter(line => line !== "");
    const questions = [];
    let currentQuestion = {};
    let collectingCorrectOptions = false;
    let collectingWrongOptions = false;
    let collectingQuestion = false;
    let correctOptionsBuffer = [];
    let wrongOptionsBuffer = "";
    let collectingReference = false;
    let referenceBuffer = [];
    let questionBuffer = ""
    let assignedTopicsBuffer = []
    let collectingAssignTopic = false
    let correctAnsExpBuffer = ""
    let collectingCorrectAnsExp = false
    let imagesBuffer = []
    let collectingImages = false



    lines.forEach(line => {

        // handle question id
        if (line.startsWith("- question_id:")) { 

            if (collectingReference) {
                collectingReference = false;
                currentQuestion.reference = referenceBuffer;
            }

            if (Object.keys(currentQuestion).length > 0) {
                questions.push(currentQuestion);
            }
            currentQuestion = { 
                question_id: line.split(":")[1]?.trim().replace(regaxExpToRemoveChar(), ""),
                correct_options: [],
                wrong_options: [],
                reference: [],
                images: [],
                assigned_topics: []
            };
            
        }

        // handle question
        else if (line.startsWith("question:")) {
            collectingQuestion = true
            questionBuffer = line.split(":")[1]?.trim().replace(regaxExpToRemoveChar(), "")
            ;
        } 
        else if(collectingQuestion) {
            if(line.startsWith("assigned_topics")) {
                collectingQuestion = false
                currentQuestion.question = questionBuffer

                /** set assign topic buffer and flag */
                collectingAssignTopic = true
                assignedTopicsBuffer = [];

            } else {
                questionBuffer+= "" + line.trim().replace(regaxExpToRemoveChar(), "")
            }
        } 
        // handle assigned topics
        else if(line.startsWith("assigned_topics:")) {
            collectingAssignTopic = true
            assignedTopicsBuffer = []
        } 
        else if(collectingAssignTopic) {
            if(line.startsWith("-")) {
                assignedTopicsBuffer.push(line.replace(regaxExpToRemoveChar(), "").trim());
            } else if(line.startsWith("correct_answers:")) {
                collectingCorrectOptions = true
                correctOptionsBuffer = []
                collectingAssignTopic = false
                currentQuestion.assigned_topics = assignedTopicsBuffer;
            } else {
                assignedTopicsBuffer[assignedTopicsBuffer.length - 1] += " " + line.trim();
            } 
        }
        // handle correct answers
        else if(line.startsWith("correct_answers:")) {
            collectingCorrectOptions = true
            correctOptionsBuffer = []
        } else if(collectingCorrectOptions) {
            if(line.startsWith('-')) {
                correctOptionsBuffer.push(line.replace(regaxExpToRemoveChar(), "").trim())
            } else if(line.startsWith("wrong_answers:")) {
                collectingCorrectOptions = false
                currentQuestion.correct_options = correctOptionsBuffer

                /** set variables for wrong options */
                collectingWrongOptions = true
                wrongOptionsBuffer = []
            } else {
                wrongOptionsBuffer[wrongOptionsBuffer.length - 1] += " " + line.trim();
            }
        } 
        // handle wrong answer
        else if(line.startsWith("wrong_answers:")) {
            collectingWrongOptions = true
            wrongOptionsBuffer = []
        } else if(collectingWrongOptions) {
            if(line.startsWith('-')) {
                wrongOptionsBuffer.push(line.replace(regaxExpToRemoveChar(), "").trim())
            } else if(line.startsWith("correct_answer_explanation")) {
                collectingWrongOptions = false
                currentQuestion.wrong_options = wrongOptionsBuffer

                /** set variables for correct answer explanation */
                collectingCorrectAnsExp = true
                correctAnsExpBuffer = line.split(":")?.slice(1)?.join(":")?.trim().replace(regaxExpToRemoveChar(), "")
            } else {
                wrongOptionsBuffer[wrongOptionsBuffer.length - 1] += " " + line.trim();
            }
        } else if(line.startsWith("correct_answer_explanation:")) {
            collectingCorrectAnsExp = true
            correctAnsExpBuffer = line.split(":")?.slice(1)?.join(":")?.trim().replace(regaxExpToRemoveChar(), "")
        } else if(collectingCorrectAnsExp) {
            if(line.startsWith("images:")) {
                collectingCorrectAnsExp = false
                currentQuestion.correct_answer_explanation = correctAnsExpBuffer

                // handle image if line start with image
                collectingImages = true
                imagesBuffer = []
            } else {
                correctAnsExpBuffer += "\n" + line;
            }
        }
        // handle image if line start with image
         else if(line.startsWith("images:")) {
            collectingImages = true
            imagesBuffer = []
        } else if(collectingImages) {
            if(line.startsWith('-')) {
                imagesBuffer.push(line.replace(regaxExpToRemoveChar(), "").trim())
            } else if(line.startsWith("reference:")) {
                collectingImages = false
                currentQuestion.images = imagesBuffer

                /** set variables for correct answer explanation */
                collectingReference = true
                referenceBuffer = []
            } else {
                imagesBuffer[imagesBuffer.length - 1] += " " + line.trim();
            }
        }
        // handle reference 
        else if(line.startsWith("reference:")) {
            collectingReference = true
            referenceBuffer = []
        } else if(collectingReference) {
            if(line.startsWith('-')) {
                referenceBuffer.push(line.replace(regaxExpToRemoveChar(), "").trim())
            } 
            else {
                referenceBuffer[referenceBuffer.length - 1] += " " + line.trim();
            }
            
        } 
        
    
             
    });

    // collect last question reference
    if (collectingReference && referenceBuffer.length > 0) {
        currentQuestion.reference = referenceBuffer;
    }

    if (Object.keys(currentQuestion).length > 0) {
        questions.push(currentQuestion);
    }
    return { questions };
}

// Function to process DOCX files and save JSON files
async function processDocxToJson(inputFolder, outputFolder) {
    if (!fs.existsSync(outputFolder)) {
        fs.mkdirSync(outputFolder, { recursive: true });
    }
    const files = fs.readdirSync(inputFolder).filter(file => file.endsWith(".docx"));
    for (const file of files) {
        const docxFilePath = path.join(inputFolder, file);
        const jsonFilePath = path.join(outputFolder, file.replace(".docx", ".json"));
        const extractedText = await extractTextFromDocx(docxFilePath);
        const jsonData = parseTextToJSON(extractedText);
        fs.writeFileSync(jsonFilePath, JSON.stringify(jsonData, null, 2));
        logger.info(`JSON Created: ${jsonFilePath}`);
    }
}

// Run the function
const inputFolder = path.resolve(__dirname, "../../../src/data/crna/topic/docx"); // Update with your DOCX file path
const outputFolder = path.resolve(__dirname, "../../../src/data/crna/topic/json");

(async () => await processDocxToJson(inputFolder, outputFolder))();
