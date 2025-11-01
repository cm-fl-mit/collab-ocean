// INSTRUCTOR DEMO VERSION
// This file is pre-configured with a shared Firebase project for workshop demos
// Students should use their own Firebase configs in the regular app.js

// Configuration
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 400;
const PIXEL_SIZE = 10;
const GRID_WIDTH = CANVAS_WIDTH / PIXEL_SIZE;
const GRID_HEIGHT = CANVAS_HEIGHT / PIXEL_SIZE;

// DEMO FIREBASE CONFIG
// Instructor: Replace this with your public demo Firebase project
// Make sure database rules are set to public read/write for the workshop
const firebaseConfig = {
    apiKey: "AIzaSyB84iXj47vSjJ2G6iDMYPf0Ew0vbb3wxxQ",
    authDomain: "ocean-canvas.firebaseapp.com",
    databaseURL: "https://ocean-canvas-default-rtdb.firebaseio.com",
    projectId: "ocean-canvas",
    storageBucket: "ocean-canvas.firebasestorage.app",
    messagingSenderId: "223695928427",
    appId: "1:223695928427:web:671c732c8c20e8144bc52e"
};

// ============================================
// NO CHANGES NEEDED BELOW THIS LINE
// ============================================

// Global variables
let database;
let currentColor = '#001F3F';
let currentBrushSize = 1;
let currentStamp = '';
let isDrawing = false;
let userId;
let pixelCount = 0;
let userCount = 0;
let myPixels = new Set();

// Initialize the app
window.addEventListener('DOMContentLoaded', () => {
    setupCanvas();
    setupControls();
    initializeFirebase();
});

// Initialize Firebase
function initializeFirebase() {
    try {
        firebase.initializeApp(firebaseConfig);
        database = firebase.database();
        userId = generateUserId();
        
        // Add workshop banner
        console.log('%c🌊 Welcome to Sync or Swim! 🐠', 'font-size: 20px; color: #0074B7; font-weight: bold;');
        console.log('%cCollaborative Ocean Canvas - Workshop Demo', 'font-size: 14px; color: #00A8E8;');
        
        // Test connection and setup
        database.ref('.info/connected').once('value').then((snapshot) => {
            console.log('✅ Connected to Firebase!');
            setupRealtimeListeners();
            setupPresence();
            setupConnectionMonitoring();
            updateConnectionStatus('connected');
            loadExistingPixels();
            
            // Clear old data if too much accumulated (demo cleanup)
            cleanupOldData();
        }).catch((error) => {
            console.error('Firebase connection failed:', error);
            handleConnectionError(error);
        });
        
    } catch (error) {
        console.error('Firebase initialization error:', error);
        alert('⚠️ Demo initialization failed!\n\nInstructor: Please check the Firebase config in app-demo.js');
    }
}

// Clean up old demo data (for workshop demos)
function cleanupOldData() {
    // Only keep last 1000 pixels for performance
    database.ref('pixels').once('value', (snapshot) => {
        const pixels = snapshot.val() || {};
        const pixelCount = Object.keys(pixels).length;
        
        if (pixelCount > 1000) {
            console.log('Cleaning up old pixels for demo...');
            // Clear all and start fresh
            database.ref('pixels').remove();
            database.ref('stamps').remove();
            alert('🧹 Canvas cleared for workshop demo! Let\'s start fresh!');
        }
    });
}

// Handle connection errors with helpful messages
function handleConnectionError(error) {
    if (error.code === 'PERMISSION_DENIED') {
        alert('⚠️ Permission denied!\n\nInstructor: Set database rules to public:\n{\n  "rules": {\n    ".read": true,\n    ".write": true\n  }\n}');
    } else {
        alert('⚠️ Connection failed!\n\n' + error.message);
    }
}

// Rest of the code remains the same as regular app.js...
// (Copy all the remaining functions from app.js here)
