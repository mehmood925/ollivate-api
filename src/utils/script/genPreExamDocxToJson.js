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

function parseTextToJSON(text) {
    const lines = text.split("\n").map(line => line.trim()).filter(line => line !== "");
    const questions = [];
    let currentQuestion = {};
    let collectingCorrectOptions = false;
    let collectingWrongOptions = false;
    let collectingQuestion = false;
    let correctOptionsBuffer = "";
    let wrongOptionsBuffer = "";
    let collectingReference = false;
    let collectingHint = false;
    let collectingRationale = false;
    let colletingRationaleImgUrl = false;
    let collectingQuestionImgUrl = false;
    let referenceBuffer = "";
    let hintBuffer = "";
    let rationaleBuffer = "";
    let questionImageUrlBuffer = ""
    let rationaleImageUrlBuffer = ""
    let questionBuffer = ""

    lines.forEach(line => {
        if (line.startsWith("Question ID:")) {  
            
            if (Object.keys(currentQuestion).length > 0) {
                questions.push(currentQuestion);
            }
            currentQuestion = { 
                question_id: line.split(":")[1]?.trim(),
                correct_options: [],
                wrong_options: [],
                reference: [],
               
            };
            collectingCorrectOptions = false;
            collectingWrongOptions = false;

            if(collectingQuestion) {
                collectingQuestion = false; 
                currentQuestion.question = questionBuffer;  
            } 
            
        }
        // else if (!currentQuestion.question_id) {
        //     return; // Skip if question ID is not set
        // } 
        else if (line.startsWith("Question:")) {
            /** Handle Rationale  */
            if(colletingRationaleImgUrl) {
                colletingRationaleImgUrl = false
                currentQuestion.rationale_img_url = rationaleImageUrlBuffer; 
            }
            collectingQuestion = true
            questionBuffer = line.replace("Question:", "").trim();

        }  
        else if (collectingQuestion) {
            questionBuffer += " " + line.trim(); 
        } 
        
        else if (line.startsWith("Question Code:")) {
            currentQuestion.question_code = line.split(":")[1]?.trim();
        } 
        else if (line.startsWith("Reference:")) {
            collectingReference = true;
            referenceBuffer = line.replace("Reference:", "").trim();
        } 
        else if (collectingReference) {
            if (line.startsWith("Hint:")) {  
                collectingReference = false; 
                currentQuestion.reference = referenceBuffer;  

                hintBuffer = line.replace("Hint:", "").trim();
                collectingHint = true;

            } else if(line.startsWith("Correct Options:")) {
                collectingReference = false; 
                currentQuestion.reference = referenceBuffer; 

                collectingCorrectOptions = true;
                collectingWrongOptions = false;
                correctOptionsBuffer = line.replace("Correct Options:", "").trim();
                if (correctOptionsBuffer.endsWith("]")) {
                    collectingCorrectOptions = false;
                    currentQuestion.correct_options = safeParseJSON(correctOptionsBuffer);
                }

            } else if( line.startsWith("Wrong Options:")) {
                collectingReference = false;  
                currentQuestion.reference = referenceBuffer;
                
                collectingWrongOptions = true;
                collectingCorrectOptions = false;
                wrongOptionsBuffer = line.replace("Wrong Options:", "").trim();
                if (wrongOptionsBuffer.endsWith("]")) {
                    collectingWrongOptions = false;
                    currentQuestion.wrong_options = safeParseJSON(wrongOptionsBuffer);
                }

            } else if(line.startsWith("Rationale:")) {
                collectingReference = false; 
                currentQuestion.reference = referenceBuffer; 

                collectingRationale = true;
                rationaleBuffer = line.replace("Rationale:", "").trim();

            }
            else {
                referenceBuffer += " " + line.trim(); 
            }
        } 

        else if (line.startsWith("Hint:")) {
            collectingHint = true;
            hintBuffer = line.replace("Hint:", "").trim();
        } 
        else if (collectingHint) {
            if (line.startsWith("Correct Options:")  
                ) {  
                collectingHint = false;  
                currentQuestion.hint = hintBuffer;  

                collectingCorrectOptions = true;
                collectingWrongOptions = false;
                correctOptionsBuffer = line.replace("Correct Options:", "").trim();
                if (correctOptionsBuffer.endsWith("]")) {
                    collectingCorrectOptions = false;
                    currentQuestion.correct_options = safeParseJSON(correctOptionsBuffer);
                }

            } else if(line.startsWith("Wrong Options:")) {
                collectingHint = false;  
                currentQuestion.hint = hintBuffer;  

                collectingWrongOptions = true;
                collectingCorrectOptions = false;
                wrongOptionsBuffer = line.replace("Wrong Options:", "").trim();
                if (wrongOptionsBuffer.endsWith("]")) {
                    collectingWrongOptions = false;
                    currentQuestion.wrong_options = safeParseJSON(wrongOptionsBuffer);
                }
            } else if(line.startsWith("Rationale:")) {
                collectingHint = false;  
                currentQuestion.hint = hintBuffer;  

                collectingRationale = true;
                rationaleBuffer = line.replace("Rationale:", "").trim();
            }
            else {
                hintBuffer += " " + line.trim();  
            }
        }

        else if (line.startsWith("Rationale:")) {
            collectingRationale = true;
            rationaleBuffer = line.replace("Rationale:", "").trim();
        } 
        else if (collectingRationale) {
            if (line.startsWith("Correct Options:")  
            ) {  
            collectingRationale = false;  
            currentQuestion.rationale = rationaleBuffer;  

            collectingCorrectOptions = true;
            collectingWrongOptions = false;
            correctOptionsBuffer = line.replace("Correct Options:", "").trim();
            if (correctOptionsBuffer.endsWith("]")) {
                collectingCorrectOptions = false;
                currentQuestion.correct_options = safeParseJSON(correctOptionsBuffer);
            }

        } else if(line.startsWith("Wrong Options:")) {
            collectingHint = false;  
            currentQuestion.hint = hintBuffer;  

            collectingWrongOptions = true;
            collectingCorrectOptions = false;
            wrongOptionsBuffer = line.replace("Wrong Options:", "").trim();
            if (wrongOptionsBuffer.endsWith("]")) {
                collectingWrongOptions = false;
                currentQuestion.wrong_options = safeParseJSON(wrongOptionsBuffer);
            }
        }
            
            else {
                rationaleBuffer += " " + line.trim(); 
            }
        }

        else if (line.startsWith("Correct Options:")) {
            
            collectingCorrectOptions = true;
            collectingWrongOptions = false;
            correctOptionsBuffer = line.replace("Correct Options:", "").trim();
            if (correctOptionsBuffer.endsWith("]")) {
                collectingCorrectOptions = false;
                currentQuestion.correct_options = safeParseJSON(correctOptionsBuffer);
            }
        } else if (collectingCorrectOptions) {
            correctOptionsBuffer += " " + line.trim();
            if (line.endsWith("]")) {
                collectingCorrectOptions = false;
                currentQuestion.correct_options = safeParseJSON(correctOptionsBuffer);
            }
        }

        else if (line.startsWith("Wrong Options:")) {
            collectingWrongOptions = true;
            collectingCorrectOptions = false;
            wrongOptionsBuffer = line.replace("Wrong Options:", "").trim();
            if (wrongOptionsBuffer.endsWith("]")) {
                collectingWrongOptions = false;
                currentQuestion.wrong_options = safeParseJSON(wrongOptionsBuffer);
            }
        } else if (collectingWrongOptions) {
            wrongOptionsBuffer += " " + line.trim();
            if (line.endsWith("]")) {
                collectingWrongOptions = false;
                currentQuestion.wrong_options = safeParseJSON(wrongOptionsBuffer);
            }
        }

        else if (line.startsWith("Question Image URL:")) {
            collectingQuestionImgUrl = true
            questionImageUrlBuffer = line.replace("Question Image URL:", "").trim();
        } 
        
        else if (collectingQuestionImgUrl) {
            if (line.startsWith("Rationale Image URL:")  
            ) {  
                collectingQuestionImgUrl = false 
                currentQuestion.question_img_url = questionImageUrlBuffer
                
                rationaleImageUrlBuffer = line.replace("Rationale Image URL:", "").trim()
                colletingRationaleImgUrl = true;
            } 
        
            else {
                questionImageUrlBuffer +=  line.trim(); 
            }
        }

        else if (line.startsWith("Rationale Image URL:")) {
           
            colletingRationaleImgUrl = true
            currentQuestion.rationale_img_url = line.replace("Rationale Image URL:", "").trim();
        } 
        else if (colletingRationaleImgUrl) {
            rationaleImageUrlBuffer +=  line.trim();     
        }
             
    });

    if (Object.keys(currentQuestion).length > 0) {
        questions.push(currentQuestion);
    }
    return { questions };
}

// Helper function: Safe JSON Parsing
function safeParseJSON(jsonString) {
    try {
        return JSON.parse(jsonString);
    } catch (error) {
        logger.info(`JSON Parse Error: ${jsonString}`);
        return jsonString.replace(/[\[\]"]/g, "").split(",").map(opt => opt.trim());
    }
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
const inputFolder = path.resolve(__dirname, "../../../src/data/srna/docx/preExam"); // Update with your DOCX file path
const outputFolder = path.resolve(__dirname, "../../../src/data/srna/json/preExam");

(async () => await processDocxToJson(inputFolder, outputFolder))();
