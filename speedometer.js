
const connectButton = document.getElementById("connectButton");
const disconnectButton = document.getElementById("disconnectButton");
const statusElement = document.getElementById("status");

const kmhElement = document.getElementById("kmh");
const mphElement = document.getElementById("mph");
const maxSpeedElement = document.getElementById("maxSpeed");
const magnetCountElement = document.getElementById("magnetCount");

const resetMaxButton = document.getElementById("resetMaxButton");

let port = null;
let reader = null;
let readTask = null;
let keepReading = false;
let maxSpeed = 0;
let lineBuffer = "";

function setStatus(message, connected = false) {
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.classList.toggle("connected", connected);
    }
}

function updateDisplay(kmh, mph, count) {
    if (kmhElement) kmhElement.textContent = kmh.toFixed(2);
    if (mphElement) mphElement.textContent = mph.toFixed(2);
    if (magnetCountElement) magnetCountElement.textContent = count;

    if (kmh > maxSpeed) {
        maxSpeed = kmh;
        if (maxSpeedElement) {
            maxSpeedElement.textContent = maxSpeed.toFixed(2);
        }
    }
}

function processSerialLine(line) {
    line = line.trim();

    if (!line.startsWith("DATA,")) return;

    const values = line.split(",");

    // Accept 4 or more fields.
    // Your ESP32 currently sends 5 fields.
    if (values.length < 4) return;

    const mph = Number(values[1]);
    const kmh = Number(values[2]);
    const count = Number(values[3]);

    // Ignore invalid readings.
    if (
        !Number.isFinite(mph) ||
        !Number.isFinite(kmh) ||
        !Number.isFinite(count)
    ) {
        return;
    }

    updateDisplay(kmh, mph, count);
}

async function connectESP32() {
    try {
        if (!("serial" in navigator)) {
            setStatus("Use Google Chrome or Microsoft Edge.");
            return;
        }

        port = await navigator.serial.requestPort();

        await port.open({ baudRate: 115200 });

        setStatus("Connected - receiving data...", true);

        connectButton.disabled = true;
        disconnectButton.disabled = false;

        keepReading = true;
        readTask = readSerialData();

    } catch (error) {
        console.error("Connection error:", error);
        setStatus("Connection failed: " + error.message);

        connectButton.disabled = false;
        disconnectButton.disabled = true;
    }
}

async function readSerialData() {
    const decoder = new TextDecoder();

    try {
        while (port && port.readable && keepReading) {
            reader = port.readable.getReader();

            try {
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
            } finally {
                reader.releaseLock();
                reader = null;
            }
        }
    } catch (error) {
        if (keepReading) {
            console.error("Serial reading error:", error);
            setStatus("Reading error: " + error.message);
        }
    } finally {
        keepReading = false;

        if (port) {
            try {
                await port.close();
            } catch (error) {
                console.error("Port close error:", error);
            }
        }

        port = null;
        reader = null;

        connectButton.disabled = false;
        disconnectButton.disabled = true;

        if (statusElement && !statusElement.textContent.startsWith("Reading error")) {
            setStatus("Disconnected");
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

    if (readTask) {
        await readTask;
        readTask = null;
    }
}

function resetMaximum() {
    maxSpeed = 0;

    if (maxSpeedElement) {
        maxSpeedElement.textContent = "0.00";
    }
}

connectButton.addEventListener("click", connectESP32);
disconnectButton.addEventListener("click", disconnectESP32);
resetMaxButton.addEventListener("click", resetMaximum);

disconnectButton.disabled = true;

setStatus("Not connected");
