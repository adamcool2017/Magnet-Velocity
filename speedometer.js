
"use strict";

const connectButton = document.getElementById("connectButton");
const disconnectButton = document.getElementById("disconnectButton");
const resetButton = document.getElementById("resetButton");

const connectionStatus = document.getElementById("connectionStatus");
const connectionMessage = document.getElementById("connectionMessage");
const statusDot = document.getElementById("statusDot");

const speedKmh = document.getElementById("speedKmh");
const speedMph = document.getElementById("speedMph");
const maxSpeedElement = document.getElementById("maxSpeed");
const magnetCountElement = document.getElementById("magnetCount");

let port = null;
let reader = null;
let keepReading = false;
let readTask = null;
let buffer = "";
let maxSpeed = 0;

function setStatus(connected, title, message) {
    connectionStatus.textContent = title;
    connectionMessage.textContent = message;
    statusDot.classList.toggle("connected", connected);
}

function updateButtons(connected) {
    connectButton.disabled = connected;
    disconnectButton.disabled = !connected;
}

function processLine(line) {
    line = line.trim();

    if (!line.startsWith("DATA,")) {
        return;
    }

    const values = line.split(",");

    if (values.length !== 4) {
        return;
    }

    const mph = Number(values[1]);
    const kmh = Number(values[2]);
    const count = Number(values[3]);

    if (
        !Number.isFinite(mph) ||
        !Number.isFinite(kmh) ||
        !Number.isFinite(count) ||
        mph < 0 ||
        kmh < 0 ||
        count < 0
    ) {
        return;
    }

    speedMph.textContent = mph.toFixed(2);
    speedKmh.textContent = kmh.toFixed(2);
    magnetCountElement.textContent = Math.floor(count);

    if (kmh > maxSpeed) {
        maxSpeed = kmh;
        maxSpeedElement.textContent = maxSpeed.toFixed(2);
    }
}

function processIncomingText(text) {
    buffer += text;

    let newlineIndex;

    while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);

        processLine(line);
    }

    // Avoid unlimited growth if the device sends malformed data.
    if (buffer.length > 2048) {
        buffer = "";
    }
}

async function connectESP32() {
    if (!("serial" in navigator)) {
        setStatus(
            false,
            "Browser not supported",
            "Please use Chrome or Microsoft Edge on desktop."
        );
        return;
    }

    try {
        setStatus(false, "Waiting for device", "Choose your ESP32 port.");

        // The browser requires this request to happen after a button click.
        port = await navigator.serial.requestPort();

        await port.open({ baudRate: 115200 });

        reader = port.readable.getReader();
        keepReading = true;
        buffer = "";

        updateButtons(true);

        setStatus(
            true,
            "Connected",
            "Receiving data from your ESP32."
        );

        readTask = readSerialData();

    } catch (error) {
        console.error("Connection error:", error);

        setStatus(
            false,
            "Connection failed",
            error.message || "Could not connect to the ESP32."
        );

        await disconnectESP32();
    }
}

async function readSerialData() {
    const decoder = new TextDecoder();

    try {
        while (keepReading && reader) {
            const result = await reader.read();

            if (result.done) {
                break;
            }

            if (result.value) {
                processIncomingText(
                    decoder.decode(result.value, { stream: true })
                );
            }
        }
    } catch (error) {
        console.error("Serial reading error:", error);

        if (keepReading) {
            setStatus(
                false,
                "Reading error",
                error.message || "The serial connection stopped."
            );
        }
    } finally {
        if (reader) {
            try {
                reader.releaseLock();
            } catch (error) {
                console.warn("Reader release:", error);
            }

            reader = null;
        }

        if (port) {
            try {
                await port.close();
            } catch (error) {
                console.warn("Port close:", error);
            }

            port = null;
        }

        keepReading = false;
        updateButtons(false);

        if (connectionStatus.textContent === "Connected") {
            setStatus(false, "Disconnected", "ESP32 connection ended.");
        }
    }
}

async function disconnectESP32() {
    keepReading = false;

    if (reader) {
        try {
            await reader.cancel();
        } catch (error) {
            console.warn("Reader cancellation:", error);
        }
    }

    if (readTask) {
        try {
            await readTask;
        } catch (error) {
            console.warn("Reader task:", error);
        }

        readTask = null;
    }

    if (port) {
        try {
            await port.close();
        } catch (error) {
            console.warn("Port closing:", error);
        }

        port = null;
    }

    reader = null;
    updateButtons(false);

    setStatus(false, "Not connected", "Connect your ESP32 using USB.");
}

connectButton.addEventListener("click", connectESP32);

disconnectButton.addEventListener("click", disconnectESP32);

resetButton.addEventListener("click", () => {
    maxSpeed = 0;
    maxSpeedElement.textContent = "0.00";
});

window.addEventListener("beforeunload", () => {
    if (reader) {
        reader.cancel().catch(() => {});
    }
});

updateButtons(false);

console.log("MAGNET VELOCITY Speedometer loaded.");
