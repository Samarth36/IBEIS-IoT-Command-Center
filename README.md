# IBEIS Edge AI Safety Command Center

IBEIS (IoT Based Edge Intelligent System) is a production-ready, real-time industrial monitoring dashboard designed to interface seamlessly with edge hardware (like the ESP32) via Firebase Realtime Database.

It features a striking "Cyberpunk Glassmorphism" UI, modular telemetry visualization, and adaptive data synchronization capable of monitoring safety parameters across multiple IoT nodes simultaneously.

## Features
- **Real-Time Synchronization**: Instantly binds to live hardware data streams (Temp, Humidity, Gas, Vibration) without requiring page refreshes.
- **Adaptive Data Mapping**: Automatically normalizes ESP32 payload variables regardless of case sensitivity (e.g., `temp` vs `Temperature`).
- **Edge-Driven Alerts**: Relies securely on edge hardware to calculate hazard conditions (`SAFE`, `WARNING`, `DANGER`), reflecting true operational states.
- **Web ML Integration**: Local browser-based computer vision (via `face-api.js`) for privacy-preserving AI camera monitoring without pushing video to the cloud.
- **Dynamic Trend Analytics**: Live charting of environmental data and hardware connectivity status using `Chart.js`.

## System Architecture

1. **Edge Node (ESP32 / Arduino)**: Reads physical sensors and pushes JSON payloads to the Firebase Realtime Database.
2. **Cloud Layer (Firebase)**: Acts as the high-speed data broker, handling authentication, routing, and persistence.
3. **Command Center (Frontend)**: A Vanilla JS/HTML dashboard utilizing custom event listeners to instantly render changes pushed by the cloud.

## Getting Started

### Prerequisites
You do not need Node.js or a bundler to run this frontend. It utilizes native ES Modules.
However, because it uses modules, you must serve it over a local web server (you cannot simply double-click `index.html`).

### Running Locally
Using Python:
```bash
python -m http.server 8000 --bind 127.0.0.1
```
Then navigate to `http://127.0.0.1:8000` in your browser.

## Hardware Data Schema (ESP32 Payload)

The dashboard uses an adaptive parser. As long as your ESP32 pushes data containing sensor keywords (e.g., `temp`, `gas`, `vibration`) inside the root or an `IBEIS` wrapper, the dashboard will catch it. 

**Recommended Firebase Schema:**
```json
{
  "IBEIS": {
    "Node1": {
      "temp": 29.5,
      "humidity": 65,
      "gas": 1141,
      "vibration": 1.2,
      "status": "DANGER",
      "timestamp": 171562461
    }
  }
}
```

## Security Notice
This project uses Firebase Authentication. Ensure your Realtime Database rules restrict unauthorized read/write access. The `firebase-config.js` contains public connection keys, which is standard for Firebase Web SDKs, but access should be secured via Firebase Security Rules.
