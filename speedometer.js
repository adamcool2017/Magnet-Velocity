
const ESP32_URL = "http://127.0.0.1:8765";

let isConnected = false;
let pollingInterval = null;

// HTML elements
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

const circumferenceInput = document.getElementById("circumferenceInput");
const applyCircumferenceButton = document.getElementById("applyCircumferenceButton");
const circumferenceStatus = document.getElementById("circumferenceStatus");


// Update connection display
function updateConnectionStatus(connected, message) {
    isConnected = connected;

    if (statusDot) {
        statusDot.classList.toggle("connected", connected);
        statusDot.classList.toggle("disconnected", !connected);
    }

    if (connectionStatus) {
        connectionStatus.textContent = connected ? "Connected" : "Not connected";
    }

    if (connectionMessage) {
        connectionMessage.textContent = message;
    }

    if (connectButton) {
        connectButton.disabled = connected;
    }

    if (disconnectButton) {
        disconnectButton.disabled = !connected;
    }
}


// Get data from ESP32 through Python bridge
async function getESP32Data() {
    const response = await fetch(`${ESP32_URL}/data`, {
        method: "GET",
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(`ESP32 returned HTTP ${response.status}`);
    }

    return await response.json();
}


// Display received data
function displayData(data) {
    if (speedKmh) {
        speedKmh.textContent = Number(data.kmh).toFixed(1);
    }

    if (speedMph) {
        speedMph.textContent = Number(data.mph).toFixed(1);
    }

    if (maxSpeed) {
        maxSpeed.textContent = Number(data.maximum).toFixed(1);
    }

    if (magnetCount) {
        magnetCount.textContent = data.count;
    }

    if (circumferenceInput && document.activeElement !== circumferenceInput) {
        circumferenceInput.value = data.circumference;
    }
}


// Connect to ESP32
async function connectESP32() {
    updateConnectionStatus(false, "Connecting to your ESP32...");

    try {
        const data = await getESP32Data();

        displayData(data);

        updateConnectionStatus(
            true,
            "Connected through your Python bridge."
        );

        startPolling();

    } catch (error) {
        console.error("Connection error:", error);

        updateConnectionStatus(
            false,
            "Connection failed. Check that your ESP32 and Python bridge are running."
        );
    }
}


// Start automatic data updates
function startPolling() {
    stopPolling();

    pollingInterval = setInterval(async () => {
        try {
            const data = await getESP32Data();
            displayData(data);

            if (!isConnected) {
                updateConnectionStatus(true, "Connection restored.");
            }

        } catch (error) {
            console.error("Data update failed:", error);

            updateConnectionStatus(
                false,
                "Lost connection. Checking again..."
            );
        }
    }, 500);
}


// Stop automatic updates
function stopPolling() {
    if (pollingInterval !== null) {
        clearInterval(pollingInterval);
        pollingInterval = null;
    }
}


// Disconnect
function disconnectESP32() {
    stopPolling();

    updateConnectionStatus(
        false,
        "Disconnected from your ESP32."
    );
}


// Reset maximum speed
async function resetMaximumSpeed() {
    try {
        const response = await fetch(`${ESP32_URL}/reset`, {
            method: "POST"
        });

        if (!response.ok) {
            throw new Error("Could not reset maximum speed.");
        }

        const data = await getESP32Data();
        displayData(data);

    } catch (error) {
        console.error("Reset error:", error);
        alert("Could not reset maximum speed. Check your connection.");
    }
}


// Change wheel circumference
async function setCircumference() {
    const circumference = Number(circumferenceInput.value);

    if (!Number.isFinite(circumference) || circumference <= 0) {
        if (circumferenceStatus) {
            circumferenceStatus.textContent = "Enter a valid circumference.";
        }
        return;
    }

    try {
        const response = await fetch(`${ESP32_URL}/set`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                circumference: circumference
            })
        });

        if (!response.ok) {
            throw new Error("Could not update circumference.");
        }

        if (circumferenceStatus) {
            circumferenceStatus.textContent =
                "Wheel circumference updated!";
        }

        const data = await getESP32Data();
        displayData(data);

    } catch (error) {
        console.error("Circumference error:", error);

        if (circumferenceStatus) {
            circumferenceStatus.textContent =
                "Update failed. Check your connection.";
        }
    }
}


// Button events
if (connectButton) {
    connectButton.addEventListener("click", connectESP32);
}

if (disconnectButton) {
    disconnectButton.addEventListener("click", disconnectESP32);
}

if (resetButton) {
    resetButton.addEventListener("click", resetMaximumSpeed);
}

if (applyCircumferenceButton) {
    applyCircumferenceButton.addEventListener("click", setCircumference);
}


// Initial display
updateConnectionStatus(
    false,
    "Start your Python bridge, then connect your ESP32."
);
