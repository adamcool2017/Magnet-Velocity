
const ESP32_URL = "http://192.168.4.1";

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

let polling = false;
let pollTimer = null;
let requestInProgress = false;

function setStatus(connected, message) {
    statusDot.classList.toggle("connected", connected);

    connectionStatus.textContent =
        connected ? "Connected wirelessly" : "Not connected";

    connectionMessage.textContent = message;

    connectButton.disabled = connected;
    disconnectButton.disabled = !connected;
}

async function getESP32Data(path) {
    const response = await fetch(`${ESP32_URL}${path}`, {
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`ESP32 error: ${response.status}`);
    }

    return await response.json();
}

function displayData(data) {
    speedKmh.textContent = Number(data.kmh).toFixed(2);
    speedMph.textContent = Number(data.mph).toFixed(2);
    maxSpeed.textContent = Number(data.maximum).toFixed(2);
    magnetCount.textContent = data.count;

    if (circumferenceInput) {
        circumferenceInput.value =
            Number(data.circumference).toFixed(3);
    }

    if (circumferenceStatus) {
        circumferenceStatus.textContent =
            `Current circumference: ${Number(data.circumference).toFixed(3)} m`;
    }
}

async function pollESP32() {
    if (!polling || requestInProgress) return;

    requestInProgress = true;

    try {
        const data = await getESP32Data("/data");

        displayData(data);

        setStatus(true, "Receiving live data over Wi-Fi.");
    } catch (error) {
        setStatus(false, "Cannot reach ESP32. Check your Wi-Fi connection.");
        stopPolling();
    } finally {
        requestInProgress = false;
    }
}

function startPolling() {
    if (polling) return;

    polling = true;
    setStatus(true, "Connecting to ESP32...");

    pollESP32();

    pollTimer = setInterval(pollESP32, 200);
}

function stopPolling() {
    polling = false;

    if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
    }

    setStatus(false, "Wireless connection stopped.");
}

async function connectESP32() {
    try {
        connectionStatus.textContent = "Connecting...";
        connectionMessage.textContent =
            "Contacting MAGNET VELOCITY...";

        const data = await getESP32Data("/data");

        displayData(data);
        startPolling();
    } catch (error) {
        setStatus(
            false,
            "Connection failed. Connect to MAGNET_VELOCITY Wi-Fi and try again."
        );
    }
}

async function resetMaximumSpeed() {
    try {
        await getESP32Data("/reset");
        maxSpeed.textContent = "0.00";
    } catch (error) {
        connectionMessage.textContent =
            "Could not reset maximum speed.";
    }
}

async function applyCircumference() {
    if (!circumferenceInput) return;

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
        circumferenceStatus.textContent =
            "Could not update circumference.";
    }
}

connectButton.addEventListener("click", connectESP32);
disconnectButton.addEventListener("click", stopPolling);

resetButton.addEventListener("click", resetMaximumSpeed);

if (applyCircumferenceButton) {
    applyCircumferenceButton.addEventListener(
        "click",
        applyCircumference
    );
}

// Automatically attempt a connection when the page opens.
connectESP32();
