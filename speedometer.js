
const connectButton = document.getElementById("connectButton");
const disconnectButton = document.getElementById("disconnectButton");

const statusElement = document.getElementById("connectionStatus");
const messageElement = document.getElementById("connectionMessage");
const statusDot = document.getElementById("statusDot");

const kmhElement = document.getElementById("speedKmh");
const mphElement = document.getElementById("speedMph");
const maxSpeedElement = document.getElementById("maxSpeed");
const magnetCountElement = document.getElementById("magnetCount");

const resetButton = document.getElementById("resetButton");

const circumferenceInput = document.getElementById("circumferenceInput");
const applyCircumferenceButton = document.getElementById("applyCircumferenceButton");
const circumferenceStatus = document.getElementById("circumferenceStatus");

let port = null;
let reader = null;
let writer = null;
let keepReading = false;
let maxSpeed = 0;
let lineBuffer = "";

let wheelCircumference = 2.100;
let circumferenceApplied = false;

function setStatus(title, message, connected = false) {
    statusElement.textContent = title;
    messageElement.textContent = message;
    statusDot.classList.toggle("connected", connected);
}

function updateDisplay(kmh, mph, count) {
    kmhElement.textContent = kmh.toFixed(2);
    mphElement.textContent = mph.toFixed(2);
    magnetCountElement.textContent = count;

    if (kmh > maxSpeed) {
        maxSpeed = kmh;
        maxSpeedElement.textContent = maxSpeed.toFixed(2);
    }
}

function processSerialLine(line) {
    line = line.trim();

    if (!line) return;

    console.log("ESP32:", line);

    if (line.startsWith("OK,CIRCUMFERENCE,")) {
        circumferenceApplied = true;
        circumferenceStatus.textContent =
            "ESP32 confirmed: " + line.split(",")[2] + " m";
        return;
    }

    if (line.startsWith("ERROR,")) {
        circumferenceStatus.textContent = "ESP32 error: " + line;
        return;
    }

    if (!line.startsWith("DATA,")) return;

    const values = line.split(",");

    if (values.length < 4) return;

    const mph = Number(values[1]);
    const kmh = Number(values[2]);
    const count = Number(values[3]);

    if (
        !Number.isFinite(mph) ||
        !Number.isFinite(kmh) ||
        !Number.isFinite(count)
    ) {
        console.log("Invalid data:", line);
        return;
    }

    updateDisplay(kmh, mph, count);
}

async function sendCircumference() {
    if (!port || !port.writable) {
        circumferenceStatus.textContent =
            "Setting saved on this page. Connect ESP32 to apply it.";
        return;
    }

    try {
        const command =
            "SET_CIRCUMFERENCE," +
            wheelCircumference.toFixed(3) +
            "\n";

        writer = port.writable.getWriter();

        await writer.write(new TextEncoder().encode(command));

        circumferenceStatus.textContent =
            "Sending " + wheelCircumference.toFixed(3) + " m to ESP32...";

    } catch (error) {
        console.error("Command error:", error);
        circumferenceStatus.textContent =
            "Could not send setting: " + error.message;

    } finally {
        if (writer) {
            writer.releaseLock();
            writer = null;
        }
    }
}

async function applyCircumference() {
    const value = Number(circumferenceInput.value);

    if (!Number.isFinite(value) || value < 0.1 || value > 5.0) {
        circumferenceStatus.textContent =
            "Enter a value between 0.1 and 5.0 metres.";
        return;
    }

    wheelCircumference = value;
    circumferenceApplied = false;

    await sendCircumference();
}

async function connectESP32() {
    try {
        if (!navigator.serial) {
            setStatus(
                "Browser not supported",
                "Please use Chrome or Microsoft Edge."
            );
            return;
        }

        port = await navigator.serial.requestPort();

        await port.open({ baudRate: 115200 });

        setStatus(
            "Receiving data",
            "ESP32 connected successfully.",
            true
        );

        connectButton.disabled = true;
        disconnectButton.disabled = false;

        keepReading = true;

        // Start reading before sending the setting.
        const readingTask = readSerialData();

        await sendCircumference();

        await readingTask;

    } catch (error) {
        console.error("Connection error:", error);

        setStatus("Connection failed", error.message);

        connectButton.disabled = false;
        disconnectButton.disabled = true;
    }
}

async function readSerialData() {
    const decoder = new TextDecoder();

    try {
        reader = port.readable.getReader();

        while (keepReading) {
            const { value, done } = await reader.read();

            if (done) break;

            if (value) {
                lineBuffer += decoder.decode(value, {
                    stream: true
                });

                const lines = lineBuffer.split(/\r?\n/);

                lineBuffer = lines.pop() || "";

                for (const line of lines) {
                    processSerialLine(line);
                }
            }
        }

    } catch (error) {
        if (keepReading) {
            console.error("Serial reading error:", error);
            setStatus("Reading error", error.message);
        }

    } finally {
        if (reader) {
            reader.releaseLock();
            reader = null;
        }

        if (port) {
            try {
                await port.close();
            } catch (error) {
                console.error("Port close error:", error);
            }
        }

        port = null;
        keepReading = false;

        connectButton.disabled = false;
        disconnectButton.disabled = true;

        if (statusElement.textContent === "Receiving data") {
            setStatus("Disconnected", "ESP32 disconnected.");
        }
    }
}

async function disconnectESP32() {
    keepReading = false;

    if (reader) {
        try {
            await reader.cancel();
        } catch (error) {
            console.error("Disconnect error:", error);
        }
    }
}

function resetMaximum() {
    maxSpeed = 0;
    maxSpeedElement.textContent = "0.00";
}

connectButton.addEventListener("click", connectESP32);
disconnectButton.addEventListener("click", disconnectESP32);
resetButton.addEventListener("click", resetMaximum);
applyCircumferenceButton.addEventListener("click", applyCircumference);

disconnectButton.disabled = true;

setStatus("Not connected", "Connect your ESP32 using USB.");
