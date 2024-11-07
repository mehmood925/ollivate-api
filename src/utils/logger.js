const fs = require('fs');
const path = require('path');

// Set up log directory path
const logDirectory = path.join(__dirname, '..', '..', 'logs');

// Ensure the logs directory exists; if not, create it
if (!fs.existsSync(logDirectory)) {
    fs.mkdirSync(logDirectory, { recursive: true });
}

// Helper function to get current date in YYYY-MM-DD format
function getDateString() {
    const date = new Date();
    return date.toISOString().split('T')[0]; // Formats as YYYY-MM-DD
}

// Helper function to get current time in UTC in HH:MM:SS format
function getUTCTimeString() {
    const date = new Date();
    return date.toISOString().split('T')[1].split('.')[0]; // Formats as HH:MM:SS
}

let currentDate = getDateString();
let logFile = fs.createWriteStream(path.join(logDirectory, `app-${currentDate}.log`), { flags: 'a' });

// Function to check if a new day has started, and update log file if necessary
function checkLogFile() {
    const newDate = getDateString();
    if (newDate !== currentDate) {
        logFile.end();
        currentDate = newDate;
        logFile = fs.createWriteStream(path.join(logDirectory, `app-${currentDate}.log`), { flags: 'a' });
    }
}

// Preserve the original console.log function
const originalConsoleLog = console.log;

// Override console.log to include a UTC timestamp
console.log = function (...args) {
    checkLogFile(); // Check if we need to switch log files for a new day
    const timestamp = `[${getUTCTimeString()} UTC]`; // Add UTC timestamp
    const logMessage = args.map(arg => (typeof arg === 'object' ? JSON.stringify(arg) : String(arg))).join(' ');
    logFile.write(`${timestamp} ${logMessage}\n`);
    originalConsoleLog.apply(console, [timestamp, ...args]); // Log to console with timestamp
};

// Optional: Regular interval check for new day (every hour)
setInterval(checkLogFile, 60 * 60 * 1000);
