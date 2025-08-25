const startButton = document.getElementById('startButton');
const video = document.getElementById('video');
const statusText = document.getElementById('status');

let cocoSsdModel = null;
let tesseractWorker = null;
let isDetecting = false;
let lastSpokenMessage = '';

// Main function to initialize models and camera
async function main() {
    statusText.textContent = 'Loading models, please wait...';
    
    // 1. Load the COCO-SSD model for object detection
    cocoSsdModel = await cocoSsd.load();
    
    // 2. Initialize Tesseract.js for OCR
    tesseractWorker = await Tesseract.createWorker('eng');

    statusText.textContent = 'Models loaded.';
    startButton.disabled = false;
    startButton.textContent = 'Start Camera';
}

startButton.addEventListener('click', async () => {
    if (!isDetecting) {
        await startCamera();
    }
});

// Function to start the camera and video feed
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' } // Prefer the rear camera
        });
        video.srcObject = stream;
        video.hidden = false;
        startButton.hidden = true;
        statusText.hidden = true;
        isDetecting = true;
        
        // Start the detection loop
        detectFrame();
    } catch (err) {
        console.error("Error accessing camera: ", err);
        statusText.textContent = 'Error: Could not access the camera. Please grant permission.';
    }
}

// The core detection loop
async function detectFrame() {
    if (!isDetecting || video.paused || video.ended) {
        return;
    }

    // --- Object Detection with TensorFlow.js ---
    const objectPredictions = await cocoSsdModel.detect(video);
    const objects = objectPredictions.map(p => p.class);
    
    // --- Text Recognition with Tesseract.js (runs less frequently for performance) ---
    // We create a temporary canvas to get an image from the video
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data: { text } } = await tesseractWorker.recognize(canvas);
    
    // --- Combine and Speak the Results ---
    let message = '';
    if (objects.length > 0) {
        message += 'I see ' + objects.join(', ') + '. ';
    }
    if (text && text.trim().length > 0) {
        message += 'The text says: ' + text.trim();
    }

    if (message && message !== lastSpokenMessage) {
        console.log("Detected:", message);
        speak(message);
        lastSpokenMessage = message;
    }

    // Loop this function for real-time analysis
    // Use a timeout to control the frequency and save CPU
    setTimeout(() => {
        requestAnimationFrame(detectFrame);
    }, 1500); // Analyze roughly every 1.5 seconds
}

// Function to speak text using the Web Speech API
function speak(text) {
    // If the browser is already speaking, don't interrupt it.
    if (speechSynthesis.speaking) {
        return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.1; // Slightly faster speech
    speechSynthesis.speak(utterance);
}

// Disable the button until models are loaded
startButton.disabled = true;
// Start loading the models as soon as the script runs
main();