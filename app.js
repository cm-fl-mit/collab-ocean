// Ocean Canvas - Collaborative Pixel Art with Firebase
// ====================================================

// Configuration
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 400;
const PIXEL_SIZE = 10; // Size of each "pixel" block
const GRID_WIDTH = CANVAS_WIDTH / PIXEL_SIZE;
const GRID_HEIGHT = CANVAS_HEIGHT / PIXEL_SIZE;

// Demo Firebase config (you can provide a public demo database)
const DEMO_CONFIG = {
    apiKey: "AIzaSyBxR9UqKvQ3T-DEMO-CONFIG",
    authDomain: "ocean-canvas-demo.firebaseapp.com",
    databaseURL: "https://ocean-canvas-demo.firebaseio.com",
    projectId: "ocean-canvas-demo",
    storageBucket: "ocean-canvas-demo.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef"
};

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
    checkForSavedConfig();
});

// Check if there's a saved config or show setup modal
function checkForSavedConfig() {
    const savedConfig = localStorage.getItem('firebaseConfig');
    if (savedConfig) {
        try {
            const config = JSON.parse(savedConfig);
            initializeFirebase(config);
        } catch (e) {
            showSetupModal();
        }
    } else {
        showSetupModal();
    }
}

// Show the setup modal
function showSetupModal() {
    const modal = document.getElementById('setup-modal');
    modal.classList.add('show');
    
    // Connect button
    document.getElementById('connect-btn').addEventListener('click', () => {
        const configText = document.getElementById('config-input').value.trim();
        if (configText) {
            try {
                // Try to parse the config (handle both JSON and JS object format)
                let config;
                if (configText.startsWith('{')) {
                    // Evaluate as JavaScript object (be careful with this in production!)
                    config = eval('(' + configText + ')');
                } else {
                    config = JSON.parse(configText);
                }
                
                localStorage.setItem('firebaseConfig', JSON.stringify(config));
                initializeFirebase(config);
                modal.classList.remove('show');
            } catch (e) {
                alert('Invalid configuration. Please check your Firebase config and try again.');
            }
        }
    });
    
    // Demo button
    document.getElementById('demo-btn').addEventListener('click', () => {
        // Note: For workshop, replace DEMO_CONFIG with a real public Firebase project
        alert('Demo mode requires a public Firebase project. Please follow the setup guide to create your own!');
        // Uncomment below if you have a real demo project:
        // initializeFirebase(DEMO_CONFIG);
        // modal.classList.remove('show');
    });
}

// Initialize Firebase
function initializeFirebase(config) {
    try {
        firebase.initializeApp(config);
        database = firebase.database();
        userId = generateUserId();
        
        setupRealtimeListeners();
        setupPresence();
        updateConnectionStatus('connected');
        
        // Load existing pixels
        loadExistingPixels();
        
    } catch (error) {
        console.error('Firebase initialization error:', error);
        alert('Failed to connect to Firebase. Please check your configuration.');
        showSetupModal();
    }
}

// Setup Canvas
function setupCanvas() {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    
    // Draw grid background
    ctx.fillStyle = '#E3F2FD';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Optional: Draw grid lines
    ctx.strokeStyle = '#B3E5FC';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= CANVAS_WIDTH; x += PIXEL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_HEIGHT; y += PIXEL_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
    }
    
    // Canvas events
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseleave', stopDrawing);
    
    // Touch events for mobile
    canvas.addEventListener('touchstart', handleTouch);
    canvas.addEventListener('touchmove', handleTouch);
    canvas.addEventListener('touchend', stopDrawing);
}

// Setup UI Controls
function setupControls() {
    // Color palette
    document.querySelectorAll('.color-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelector('.color-btn.active')?.classList.remove('active');
            btn.classList.add('active');
            currentColor = btn.dataset.color;
            currentStamp = ''; // Clear stamp when selecting color
            document.querySelector('.stamp-btn.active')?.classList.remove('active');
            document.querySelector('.stamp-btn[data-stamp=""]').classList.add('active');
        });
    });
    
    // Brush size
    document.querySelectorAll('.brush-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelector('.brush-btn.active')?.classList.remove('active');
            btn.classList.add('active');
            currentBrushSize = parseInt(btn.dataset.size);
        });
    });
    
    // Stamps
    document.querySelectorAll('.stamp-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelector('.stamp-btn.active')?.classList.remove('active');
            btn.classList.add('active');
            currentStamp = btn.dataset.stamp;
            
            const canvas = document.getElementById('canvas');
            if (currentStamp) {
                canvas.classList.add('stamp-cursor');
            } else {
                canvas.classList.remove('stamp-cursor');
            }
        });
    });
    
    // Clear button
    document.getElementById('clear-btn').addEventListener('click', clearMyPixels);
    
    // Download button
    document.getElementById('download-btn').addEventListener('click', downloadCanvas);
}

// Drawing functions
function startDrawing(e) {
    if (!database) return;
    isDrawing = true;
    draw(e);
}

function draw(e) {
    if (!database) return;
    if (!isDrawing && !currentStamp) return;
    
    const canvas = document.getElementById('canvas');
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / PIXEL_SIZE);
    const y = Math.floor((e.clientY - rect.top) / PIXEL_SIZE);
    
    if (x >= 0 && x < GRID_WIDTH && y >= 0 && y < GRID_HEIGHT) {
        if (currentStamp) {
            // Place stamp
            if (e.type === 'mousedown' || e.type === 'touchstart') {
                sendStamp(x, y, currentStamp);
            }
        } else {
            // Draw pixels
            sendPixel(x, y, currentColor, currentBrushSize);
        }
    }
}

function stopDrawing() {
    isDrawing = false;
}

function handleTouch(e) {
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = new MouseEvent(e.type === 'touchstart' ? 'mousedown' : 
                                     e.type === 'touchmove' ? 'mousemove' : 'mouseup', {
        clientX: touch.clientX,
        clientY: touch.clientY
    });
    document.getElementById('canvas').dispatchEvent(mouseEvent);
}

// Send pixel to Firebase
function sendPixel(x, y, color, size = 1) {
    const pixels = [];
    const halfSize = Math.floor(size / 2);
    
    for (let dx = -halfSize; dx < size - halfSize; dx++) {
        for (let dy = -halfSize; dy < size - halfSize; dy++) {
            const px = x + dx;
            const py = y + dy;
            if (px >= 0 && px < GRID_WIDTH && py >= 0 && py < GRID_HEIGHT) {
                pixels.push({ x: px, y: py, color: color });
            }
        }
    }
    
    pixels.forEach(pixel => {
        const pixelRef = database.ref('pixels').push({
            ...pixel,
            userId: userId,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        });
        myPixels.add(pixelRef.key);
    });
}

// Send stamp to Firebase
function sendStamp(x, y, stamp) {
    database.ref('stamps').push({
        x: x,
        y: y,
        stamp: stamp,
        userId: userId,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    });
}

// Setup realtime listeners
function setupRealtimeListeners() {
    // Listen for new pixels
    database.ref('pixels').on('child_added', (snapshot) => {
        const pixel = snapshot.val();
        drawPixel(pixel.x, pixel.y, pixel.color);
        pixelCount++;
        updateStats();
    });
    
    // Listen for removed pixels
    database.ref('pixels').on('child_removed', (snapshot) => {
        const pixel = snapshot.val();
        clearPixel(pixel.x, pixel.y);
        pixelCount--;
        updateStats();
    });
    
    // Listen for stamps
    database.ref('stamps').on('child_added', (snapshot) => {
        const stamp = snapshot.val();
        drawStamp(stamp.x, stamp.y, stamp.stamp);
    });
    
    // Listen for active users
    database.ref('presence').on('value', (snapshot) => {
        userCount = snapshot.numChildren();
        updateStats();
    });
}

// Load existing pixels
function loadExistingPixels() {
    database.ref('pixels').once('value', (snapshot) => {
        const pixels = snapshot.val() || {};
        Object.values(pixels).forEach(pixel => {
            drawPixel(pixel.x, pixel.y, pixel.color);
        });
        pixelCount = Object.keys(pixels).length;
        updateStats();
    });
    
    database.ref('stamps').once('value', (snapshot) => {
        const stamps = snapshot.val() || {};
        Object.values(stamps).forEach(stamp => {
            drawStamp(stamp.x, stamp.y, stamp.stamp);
        });
    });
}

// Draw a pixel on the canvas
function drawPixel(x, y, color) {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = color;
    ctx.fillRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
    
    // Redraw grid line
    ctx.strokeStyle = '#B3E5FC33';
    ctx.strokeRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
}

// Clear a pixel
function clearPixel(x, y) {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#E3F2FD';
    ctx.fillRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
    
    ctx.strokeStyle = '#B3E5FC';
    ctx.strokeRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
}

// Draw a stamp (emoji)
function drawStamp(x, y, stamp) {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    ctx.font = `${PIXEL_SIZE * 2}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stamp, (x + 1) * PIXEL_SIZE, (y + 1) * PIXEL_SIZE);
}

// Clear user's own pixels
function clearMyPixels() {
    if (!database) return;
    
    if (confirm('Clear all your pixels? This cannot be undone!')) {
        myPixels.forEach(pixelId => {
            database.ref(`pixels/${pixelId}`).remove();
        });
        myPixels.clear();
    }
}

// Download canvas as image
function downloadCanvas() {
    const canvas = document.getElementById('canvas');
    const link = document.createElement('a');
    link.download = `ocean-canvas-${Date.now()}.png`;
    link.href = canvas.toDataURL();
    link.click();
}

// Setup presence system
function setupPresence() {
    const userRef = database.ref('presence').child(userId);
    
    userRef.set({
        userId: userId,
        joinedAt: firebase.database.ServerValue.TIMESTAMP
    });
    
    userRef.onDisconnect().remove();
    
    // Optional: Track cursor position
    document.getElementById('canvas').addEventListener('mousemove', (e) => {
        const rect = e.target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        database.ref(`cursors/${userId}`).set({
            x: x / CANVAS_WIDTH,
            y: y / CANVAS_HEIGHT,
            color: currentColor
        });
    });
    
    // Listen for other cursors
    database.ref('cursors').on('value', (snapshot) => {
        const cursors = snapshot.val() || {};
        updateCursors(cursors);
    });
}

// Update cursor display
function updateCursors(cursors) {
    const container = document.getElementById('cursors');
    container.innerHTML = '';
    
    Object.entries(cursors).forEach(([id, cursor]) => {
        if (id !== userId) {
            const cursorEl = document.createElement('div');
            cursorEl.className = 'cursor';
            cursorEl.style.left = `${cursor.x * 100}%`;
            cursorEl.style.top = `${cursor.y * 100}%`;
            cursorEl.style.borderColor = cursor.color;
            container.appendChild(cursorEl);
        }
    });
}

// Update statistics display
function updateStats() {
    document.getElementById('pixel-count').textContent = `${pixelCount} pixels`;
    document.getElementById('user-count').textContent = `${userCount} ${userCount === 1 ? 'swimmer' : 'swimmers'}`;
}

// Update connection status
function updateConnectionStatus(status) {
    const indicator = document.querySelector('.status-indicator');
    const text = document.querySelector('.status-text');
    
    indicator.className = `status-indicator ${status}`;
    text.textContent = status === 'connected' ? 'Connected' : 
                      status === 'disconnected' ? 'Disconnected' : 'Connecting...';
}

// Generate unique user ID
function generateUserId() {
    return 'user_' + Math.random().toString(36).substr(2, 9);
}

// Firebase connection state
firebase.database().ref('.info/connected').on('value', (snapshot) => {
    if (snapshot.val() === true) {
        updateConnectionStatus('connected');
    } else {
        updateConnectionStatus('disconnected');
    }
});
