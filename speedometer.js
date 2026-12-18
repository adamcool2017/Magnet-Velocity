

// ==========================================
// MAGNET VELOCITY
// Wireless ESP32 Speedometer
// ==========================================

const ESP32_URL = "http://192.168.102.14";

// HTML ELEMENTS
const statusDot = document.getElementById("statusDot");
const connectionStatus = document.getElementById("connectionStatus");
const connectionMessage = document.getElementById("connectionMessage");

const connectButton = document.getElementById("connectButton");
const disconnectButton = document.getElementById("disconnectButton");

const speedKmh = document.getElementById("speedKmh");
const speedMph = document.getElementById("speedMph");
const maxSpeed = document.getElementById("maxSpeed");
const magnetCount = document.getElementById("magnetCount");

const resetButton = document.getElementById("resetButton");

const circumferenceInput =
    document.getElementById("circumferenceInput");

const applyCircumferenceButton =
    document.getElementById("applyCircumferenceButton");

const circumferenceStatus =
    document.getElementById("circumferenceStatus");

// CONNECTION VARIABLES
let polling = false;
let pollTimer = null;
let requestInProgress = false;

// ==========================================
// STATUS DISPLAY
// ==========================================

function setStatus(connected, message) {
    statusDot.classList.toggle("connected", connected);

    connectionStatus.textContent = connected
        ? "Connected wirelessly"
        : "Not connected";

    connectionMessage.textContent = message;

    connectButton.disabled = connected;
    disconnectButton.disabled = !connected;
}

// ==========================================
// ESP32 REQUEST
// ==========================================

async function getESP32Data(path) {
    const response = await fetch(`${ESP32_URL}${path}`, {
        method: "GET",
        mode: "cors",
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`ESP32 HTTP error: ${response.status}`);
    }

    return await response.json();
}

// ==========================================
// UPDATE DASHBOARD
// ==========================================

function displayData(data) {
    speedKmh.textContent = Number(data.kmh).toFixed(2);
    speedMph.textContent = Number(data.mph).toFixed(2);
    maxSpeed.textContent = Number(data.maximum).toFixed(2);

    magnetCount.textContent = data.count;

    circumferenceInput.value =
        Number(data.circumference).toFixed(3);

    circumferenceStatus.textContent =
        `Current circumference: ${Number(data.circumference).toFixed(3)} m`;
}

// ==========================================
// LIVE DATA
// ==========================================

async function pollESP32() {
    if (!polling || requestInProgress) return;

    requestInProgress = true;

    try {
        const data = await getESP32Data("/data");

        displayData(data);

        setStatus(
            true,
            "Receiving live data over home Wi-Fi."
        );

    } catch (error) {
        console.error("MAGNET VELOCITY ERROR:", error);

        stopPolling();

        setStatus(
            false,
            "Connection lost. Check browser permissions and ESP32 Wi-Fi."
        );

    } finally {
        requestInProgress = false;
    }
}

// ==========================================
// START CONNECTION
// ==========================================

function startPolling() {
    if (polling) return;

    polling = true;

    setStatus(true, "Receiving live data...");

    pollESP32();

    pollTimer = setInterval(pollESP32, 200);
}

// ==========================================
// STOP CONNECTION
// ==========================================

function stopPolling() {
    polling = false;

    if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
    }

    setStatus(false, "Wireless connection stopped.");
}

// ==========================================
// CONNECT BUTTON
// ==========================================

async function connectESP32() {
    connectButton.disabled = true;

    connectionStatus.textContent = "Connecting...";

    connectionMessage.textContent =
        "Contacting MAGNET VELOCITY at 192.168.102.14...";

    try {
        const data = await getESP32Data("/data");

        displayData(data);

        startPolling();

    } catch (error) {
        console.error("CONNECTION FAILED:", error);

        setStatus(
            false,
            "Connection failed. Check the browser console for details."
        );
    }
}

// ==========================================
// RESET MAXIMUM SPEED
// ==========================================

async function resetMaximumSpeed() {
    try {
        await getESP32Data("/reset");

        maxSpeed.textContent = "0.00";

    } catch (error) {
        console.error("RESET ERROR:", error);

        connectionMessage.textContent =
            "Could not reset maximum speed.";
    }
}

// ==========================================
// WHEEL CIRCUMFERENCE
// ==========================================

async function applyCircumference() {
    const value = Number(circumferenceInput.value);

    if (!Number.isFinite(value) || value < 0.1 || value > 5) {
        circumferenceStatus.textContent =
            "Enter a value between 0.1 and 5.0 metres.";

        return;
    }

    try {
        const result = await getESP32Data(
            `/set?circumference=${encodeURIComponent(value)}`
        );

        if (result.status === "updated") {
            circumferenceStatus.textContent =
                `Updated to ${value.toFixed(3)} m`;
        } else {
            circumferenceStatus.textContent =
                "The ESP32 rejected the setting.";
        }

    } catch (error) {
        console.error("CIRCUMFERENCE ERROR:", error);

        circumferenceStatus.textContent =
            "Could not update circumference.";
    }
}

// ==========================================
// BUTTON EVENTS
// ==========================================

connectButton.addEventListener("click", connectESP32);

disconnectButton.addEventListener("click", stopPolling);

resetButton.addEventListener("click", resetMaximumSpeed);

applyCircumferenceButton.addEventListener(
    "click",
    applyCircumference
);

// ==========================================
// INITIAL STATE
// ==========================================

setStatus(
    false,
    "Connect your ESP32 using your home Wi-Fi."
);

console.log("MAGNET VELOCITY loaded.");
console.log("ESP32 address:", ESP32_URL);
