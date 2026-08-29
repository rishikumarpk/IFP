# Thermal Eye — Claude Project Context

## 1. Project Overview

**Thermal Eye** is a Raspberry Pi 5–based thermal search-and-rescue application.

The current hardware is:

- **AMG8833** thermal infrared camera — 8×8 thermal array
- **Raspberry Pi 5**
- **Quectel L80-M39 / HW-658** GPS module
- Laptop running the Thermal Eye application

The repository contains the existing Thermal Eye application and supporting code.

**Before changing anything, inspect the complete repository and understand the existing architecture.** In particular, inspect the current webcam capture path, person-detection pipeline, frontend/backend communication, GPS handling, and existing AMG8833 code.

Do not unnecessarily rewrite working components.

---

# 2. Main Objective

The existing Thermal Eye application currently uses the **laptop's webcam** as its camera source.

The target system is:

```text
                    RASPBERRY PI 5
                 ┌───────────────────┐
                 │                   │
                 │     AMG8833       │
                 │   8 × 8 thermal   │
                 │      array        │
                 │        │          │
                 │       I²C         │
                 │        │          │
                 │        ▼          │
                 │ Thermal Capture   │
                 │                   │
                 │     GPS UART      │
                 │        │          │
                 │        ▼          │
                 │    GPS Parser     │
                 └─────────┬─────────┘
                           │
                        Network
                           │
                           ▼
                    LAPTOP / THERMAL EYE
                 ┌──────────────────────┐
                 │                      │
                 │ Live thermal feed    │
                 │        │             │
                 │        ▼             │
                 │ Person detection     │
                 │        │             │
                 │        ▼             │
                 │ Detection results    │
                 │                      │
                 │ GPS coordinates      │
                 │        │             │
                 │        ▼             │
                 │ UI / map / alerts    │
                 └──────────────────────┘
```

The required end result is:

1. Capture the **AMG8833 thermal feed** using the Raspberry Pi.
2. Send the thermal feed to the laptop.
3. Display the thermal feed inside Thermal Eye.
4. Replace the laptop webcam as the primary camera source.
5. Run the existing person-detection workflow on the thermal feed.
6. Receive GPS coordinates from the Raspberry Pi's physical GPS module.
7. Display those actual GPS coordinates in Thermal Eye.
8. Associate person detections/events with the current valid GPS coordinates where applicable.

---

# 3. Current Thermal Camera Hardware

## 3.1 Sensor

The current thermal camera is:

**AMG8833**

It is an **8×8 pixel infrared thermal array**.

This is the current camera.

### IMPORTANT

Do **not** use MLX90640-specific code, libraries, assumptions, resolutions, or addresses.

The old MLX90640 hardware was replaced.

References to:

```text
MLX90640
MLX9064X
adafruit_mlx90640
32×24
0x33
```

are from the previous hardware setup and should not be treated as the current thermal-camera configuration.

---

# 4. AMG8833 Wiring

The current AMG8833 wiring to Raspberry Pi 5 is:

| AMG8833 | Raspberry Pi 5 |
|---|---|
| VIN | Pin 1 — 3.3V |
| GND | Pin 6 — GND |
| SCL | Pin 5 — GPIO 3 / I²C SCL |
| SDA | Pin 3 — GPIO 2 / I²C SDA |
| INT | Leave disconnected |
| AD0 | Leave disconnected |

With AD0 disconnected, the expected I²C address is:

```text
0x69
```

The Raspberry Pi uses I²C bus 1 for the GPIO header.

Check the sensor with:

```bash
sudo i2cdetect -y 1
```

The AMG8833 should appear at:

```text
69
```

If it does not appear, troubleshoot I²C/hardware before debugging the application.

---

# 5. AMG8833 Software

The required CircuitPython library is:

```bash
pip install adafruit-circuitpython-amg88xx
```

The thermal-camera prototype/application file is:

```text
stream_amg8833.py
```

The existing repository may contain this file or related AMG8833 code.

**Inspect existing code before creating another implementation.**

---

# 6. AMG8833 Thermal Data

The AMG8833 provides:

```text
8 × 8 = 64 thermal pixels
```

This is fundamentally different from the previous MLX90640:

```text
MLX90640 → 32 × 24
AMG8833  → 8 × 8
```

Do not reuse MLX90640 reshape or preprocessing logic.

For visualization, the 8×8 thermal data can be normalized, color-mapped, and upscaled.

For example:

```text
AMG8833 raw temperatures
        ↓
8×8 thermal matrix
        ↓
normalization / thermal colormap
        ↓
upscale for display
        ↓
Thermal Eye
```

However, preserve the raw temperature information whenever practical because the person-detection pipeline may eventually benefit from actual thermal values rather than only a colorized image.

---

# 7. Thermal Streaming

A previous prototype uses a Raspberry Pi Python process to capture the AMG8833 and expose a stream to the laptop.

The intended concept is:

```text
AMG8833
   ↓
Raspberry Pi
   ↓
stream_amg8833.py
   ↓
thermal frame
   ↓
network stream/API
   ↓
laptop
   ↓
Thermal Eye
```

The exact transport should be chosen based on the existing repository.

Possible approaches include:

- MJPEG over HTTP
- REST/API frame endpoint
- WebSocket
- another existing project mechanism

**Do not introduce a new communication architecture if the repository already has an appropriate one.**

---

# 8. Person Detection

The existing Thermal Eye repository contains a person-detection pipeline.

## Required change

Currently:

```text
Laptop webcam
      ↓
Person detection
      ↓
Thermal Eye
```

Target:

```text
AMG8833
      ↓
Raspberry Pi
      ↓
Thermal stream
      ↓
Thermal Eye
      ↓
Person detection
      ↓
Detection results
```

The laptop webcam should no longer be the primary input for person detection.

### Before modifying the detector

Inspect:

- Current detection model
- Model input dimensions
- Input color format
- Preprocessing
- Normalization
- Confidence threshold
- Bounding-box processing
- Model type/framework
- Current webcam capture implementation
- Whether the model was trained for RGB images or thermal imagery

**Do not silently replace the existing model.**

If the current detector expects a conventional RGB webcam frame, determine how the AMG8833-derived thermal image should be adapted.

Because AMG8833 is only 8×8, consider whether the current model can meaningfully operate on the raw resolution or whether an existing thermal preprocessing/upscaling pipeline is required.

---

# 9. Thermal Feed UI

Thermal Eye should display the **real AMG8833 feed**.

The UI should not continue showing the laptop webcam once the Raspberry Pi thermal stream is connected.

At minimum, the thermal area should provide:

- Live AMG8833 visualization
- Person bounding boxes if detection succeeds
- Detection confidence
- Number of detected people

Follow the existing Thermal Eye UI/design rather than creating an unrelated interface.

---

# 10. GPS Hardware

The GPS module is:

**Quectel L80-M39 / HW-658**

It communicates through UART.

### Current wiring

| GPS | Raspberry Pi 5 |
|---|---|
| VCC | 3.3V supply |
| GND | GND |
| TXD | Pin 10 — GPIO 15 / UART RX |
| RXD | Pin 8 — GPIO 14 / UART TX |

The TX/RX connection is crossed:

```text
GPS TXD → Raspberry Pi RX
GPS RXD → Raspberry Pi TX
```

The remaining control pins are not required for basic GPS operation.

---

# 11. GPS UART Configuration

The working GPIO UART device is:

```text
/dev/ttyAMA0
```

The GPS is currently transmitting at:

```text
115200 baud
```

Serial format:

```text
8N1
```

The working manual test is:

```bash
sudo stty -F /dev/ttyAMA0 115200 cs8 -cstopb -parenb -ixon -ixoff raw
cat /dev/ttyAMA0
```

This produced valid NMEA sentences including:

```text
$GNGGA,...
$GNRMC,...
$GPGSV,...
$GLGSV,...
$GAGSV,...
$GBGSV,...
```

Therefore:

**GPS → Raspberry Pi UART communication is confirmed working.**

### Python configuration

Use:

```python
serial.Serial(
    '/dev/ttyAMA0',
    baudrate=115200,
    timeout=1
)
```

Do not revert to:

```text
/dev/serial0
9600 baud
```

without a specific reason.

---

# 12. GPS Fix and Coordinates

The GPS initially had no fix, but later successfully produced:

```text
Latitude: 12.778498
Longitude: 80.213214
Satellites: 6
```

These values prove the GPS can obtain a valid position.

**These coordinates must NOT be hard-coded into the application.**

They are only a development/test observation.

The application must always use coordinates received from the physical GPS module.

---

# 13. GPS Status

The application previously showed:

```text
Status: Searching for satellites (No fix yet)
Lat: 12.778498
Lon: 80.213214
Sats: 6
```

This indicates a GPS status/UI logic issue because valid coordinates were already being displayed.

### Required behavior

When a valid GPS fix exists:

```text
GPS: Locked
Latitude: <actual GPS latitude>
Longitude: <actual GPS longitude>
Satellites: <actual satellite count>
```

When no valid fix exists:

```text
GPS: Searching for satellites
Latitude: N/A
Longitude: N/A
Satellites: <actual value if available>
```

The application must determine status from the parsed GPS data, not from an arbitrary timer.

---

# 14. GPS Coordinate Integrity

This is a critical requirement.

Thermal Eye must display coordinates coming from:

```text
Quectel L80-M39
        ↓
NMEA
        ↓
Raspberry Pi
        ↓
GPS parser
        ↓
Thermal Eye
```

Do NOT:

- hard-code latitude/longitude
- use the laptop's location
- use browser geolocation as the GPS source
- generate fake coordinates
- silently substitute old coordinates when there is no valid fix

If last-known coordinates are displayed, clearly label them as **last known location**.

---

# 15. Detection + GPS Association

When a person is detected, the application should be capable of associating the detection with the **current valid GPS position**.

Conceptually:

```text
Thermal frame
     │
     ├──► Person detection
     │          │
     │          ▼
     │      Detection
     │
GPS data
     │
     └──► Current valid coordinates
                    │
                    ▼
             Detection event
             + location
```

For example:

```text
Person detected
Confidence: 94%
Latitude: <current GPS latitude>
Longitude: <current GPS longitude>
Timestamp: <event timestamp>
```

The exact implementation should follow the repository's existing event/data model.

---

# 16. Recommended System Architecture

A likely architecture is:

```text
                 RASPBERRY PI 5
        ┌─────────────────────────────┐
        │                             │
        │  AMG8833                    │
        │    │                        │
        │    ▼                        │
        │ Thermal Capture              │
        │    │                        │
        │    ▼                        │
        │ Thermal Stream/API           │
        │                             │
        │  L80-M39 GPS                │
        │    │                        │
        │    ▼                        │
        │ GPS Parser                  │
        │                             │
        └──────────────┬──────────────┘
                       │
                    Network
                       │
                       ▼
                 LAPTOP
        ┌─────────────────────────────┐
        │      Thermal Eye            │
        │                             │
        │ Thermal Feed                │
        │      │                      │
        │      ▼                      │
        │ Person Detection            │
        │      │                      │
        │      ▼                      │
        │ Detection Results           │
        │                             │
        │ GPS Coordinates             │
        │      │                      │
        │      ▼                      │
        │ Map / UI / Alerts           │
        └─────────────────────────────┘
```

This is a conceptual architecture.

**Inspect the existing repository before implementing it.** Adapt the architecture to the existing frontend/backend structure.

---

# 17. Development Workflow

## Step 1 — Inspect repository

Before coding, identify:

- Frontend framework
- Backend framework
- Project entry points
- Current webcam capture file
- Current camera abstraction
- Person-detection code
- Model files
- Model loading code
- Preprocessing
- Inference pipeline
- Existing GPS code
- Existing AMG8833 code
- Existing Raspberry Pi scripts
- API endpoints
- WebSockets, if any
- Environment/config files
- Dependencies
- Startup commands

## Step 2 — Map the existing data flow

Document:

```text
Camera → Frame → Preprocessing → Detection → UI
```

and:

```text
GPS → Parser → Backend → UI
```

## Step 3 — Integrate AMG8833

First make sure:

```text
AMG8833 → Raspberry Pi → thermal frame
```

works independently.

## Step 4 — Send thermal data to laptop

Verify:

```text
Raspberry Pi → network → laptop
```

before integrating person detection.

## Step 5 — Display thermal feed

Replace the webcam display with AMG8833.

## Step 6 — Connect detection

Feed the AMG8833-derived frame into the existing person-detection pipeline.

## Step 7 — Integrate GPS

Use:

```text
/dev/ttyAMA0
115200
```

and pass actual parsed coordinates to Thermal Eye.

## Step 8 — Connect detection to location

Associate detection events with the current valid GPS coordinates.

## Step 9 — Test the complete pipeline

Verify the physical hardware and application together.

---

# 18. Debugging Rules

### AMG8833

Debug in this order:

1. Check I²C is enabled.
2. Run:
   ```bash
   sudo i2cdetect -y 1
   ```
3. Confirm address `0x69`.
4. Confirm the AMG8833 library works.
5. Confirm an 8×8 temperature matrix is received.
6. Confirm thermal visualization works.
7. Confirm the Pi can stream/send frames.
8. Confirm laptop receives them.
9. Confirm Thermal Eye displays them.
10. Confirm person detection uses those frames.

### GPS

Debug in this order:

1. Verify UART device.
2. Verify `/dev/ttyAMA0`.
3. Verify 115200 baud.
4. Verify NMEA output.
5. Verify GPS fix.
6. Verify parsed latitude/longitude.
7. Verify coordinates reach the laptop.
8. Verify UI status.
9. Verify detection events use current GPS coordinates.

---

# 19. Important Hardware History

The project previously used/was configured for an **MLX90640**.

That hardware has now been replaced by an **AMG8833**.

Therefore:

### Old / obsolete thermal configuration

```text
MLX90640
32×24
0x33
adafruit_mlx90640
```

### Current thermal configuration

```text
AMG8833
8×8
0x69
adafruit-circuitpython-amg88xx
stream_amg8833.py
```

Do not mix these configurations.

The GPS configuration is separate and remains:

```text
Quectel L80-M39 / HW-658
/dev/ttyAMA0
115200 baud
```

---

# 20. Definition of Done

The integration is complete when:

- [ ] AMG8833 is detected over I²C at `0x69`.
- [ ] Raspberry Pi captures real AMG8833 thermal data.
- [ ] Thermal data is streamed/transmitted to the laptop.
- [ ] Thermal Eye displays the real AMG8833 feed.
- [ ] Laptop webcam is no longer the primary camera source.
- [ ] Person detection runs on the AMG8833 thermal feed.
- [ ] Detection results appear in the existing UI.
- [ ] GPS communicates through `/dev/ttyAMA0` at 115200 baud.
- [ ] GPS NMEA data is parsed correctly.
- [ ] GPS obtains and exposes a valid fix when available.
- [ ] Thermal Eye displays the actual GPS latitude and longitude.
- [ ] GPS status accurately reflects fix/no-fix state.
- [ ] GPS coordinates are never hard-coded.
- [ ] Person detections can be associated with current valid GPS coordinates.
- [ ] Existing Thermal Eye functionality is preserved.
- [ ] No MLX90640-specific assumptions remain in the active AMG8833 camera pipeline.

---

# 21. First Task for Claude

**Do not immediately start coding.**

First inspect the complete repository.

Then provide a concise analysis covering:

1. Current project architecture.
2. Current webcam capture path.
3. Current person-detection path.
4. Current AMG8833 implementation.
5. Current GPS implementation.
6. How frames currently reach the frontend.
7. How GPS data currently reaches the frontend.
8. What needs to change to replace the webcam with AMG8833.
9. What needs to change to ensure GPS coordinates come from the physical GPS.
10. A minimal implementation plan.

Only after this analysis should implementation begin.

The primary objective is:

> **Replace the laptop webcam with the real Raspberry Pi-connected AMG8833 thermal feed, run person detection on that thermal feed, and display/associate the real Quectel GPS coordinates throughout Thermal Eye.**
