import time
import threading
import board
import busio
import adafruit_amg88xx
import numpy as np
import cv2
import serial
import pynmea2
from flask import Flask, Response, jsonify

app = Flask(__name__)

# --- Initialize AMG8833 Thermal Sensor ---
i2c = busio.I2C(board.SCL, board.SDA, frequency=400000)
amg = adafruit_amg88xx.AMG88XX(i2c)

# --- Global GPS Data Store ---
gps_data = {
    "latitude": None,
    "longitude": None,
    "altitude": None,
    "satellites": 0,
    "status": "Searching for fix..."
}

def read_gps():
    """Background thread to read and parse NMEA sentences from UART."""
    global gps_data
    try:
        # On Raspberry Pi 5, the primary hardware UART is /dev/ttyAMA0 (or /dev/serial0)
        ser = serial.Serial('/dev/ttyAMA0', baudrate=115200, timeout=1)
        while True:
            try:
                line = ser.readline().decode('ascii', errors='replace')
                if line.startswith('$GPGGA') or line.startswith('$GNGGA'):
                    msg = pynmea2.parse(line)
                    if msg.latitude and msg.longitude:
                        gps_data["latitude"] = round(msg.latitude, 6)
                        gps_data["longitude"] = round(msg.longitude, 6)
                        gps_data["altitude"] = f"{msg.altitude} {msg.altitude_units}"
                        gps_data["satellites"] = int(msg.num_sats) if msg.num_sats else 0
                        gps_data["status"] = "Locked"
                    else:
                        gps_data["status"] = "Searching for satellites (No fix yet)"
            except Exception:
                continue
    except Exception as e:
        gps_data["status"] = f"Serial Error: {e}"

# Start GPS reading thread
threading.Thread(target=read_gps, daemon=True).start()

def generate_frames():
    while True:
        try:
            pixels = np.array(amg.pixels)
            img_min, img_max = np.min(pixels), np.max(pixels)
            if img_max == img_min:
                img_max += 0.1

            norm_img = np.uint8((pixels - img_min) / (img_max - img_min) * 255)
            color_img = cv2.applyColorMap(norm_img, cv2.COLORMAP_INFERNO)
            color_img = cv2.resize(color_img, (640, 640), interpolation=cv2.INTER_CUBIC)

            # Overlay GPS info directly onto the video frame
            status_text = f"GPS: {gps_data['status']}"
            cv2.putText(color_img, status_text, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

            if gps_data["latitude"]:
                loc_text = f"Lat: {gps_data['latitude']} Lon: {gps_data['longitude']}"
                cv2.putText(color_img, loc_text, (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

            ret, buffer = cv2.imencode('.jpg', color_img)
            frame_bytes = buffer.tobytes()

            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')

            time.sleep(0.1)
        except Exception:
            continue

@app.route('/')
def index():
    return """
    <html>
        <head><title>Thermal + GPS Stream</title></head>
        <body style="font-family: sans-serif; text-align: center; background: #121212; color: white;">
            <h1>AMG8833 Thermal Feed & Telemetry</h1>
            <img src="/video_feed" style="border-radius: 8px; border: 2px solid #444;"/><br/><br/>
            <div id="gps" style="font-size: 1.2rem;">Loading GPS...</div>
            <script>
                setInterval(() => {
                    fetch('/gps').then(r => r.json()).then(data => {
                        document.getElementById('gps').innerHTML =
                            `<b>Status:</b> ${data.status} | <b>Lat:</b> ${data.latitude || 'N/A'} | <b>Lon:</b> ${data.longitude || 'N/A'} | <b>Sats:</b> ${data.satellites}`;
                    });
                }, 1000);
            </script>
        </body>
    </html>
    """

@app.route('/video_feed')
def video_feed():
    return Response(generate_frames(), mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/gps')
def get_gps():
    """Endpoint for your external application to poll raw GPS data"""
    return jsonify(gps_data)

@app.route('/thermal_data')
def get_thermal_data():
    """Raw 8x8 Celsius temperature matrix, for client-side blob detection."""
    try:
        pixels = np.array(amg.pixels).tolist()
        return jsonify({"pixels": pixels, "timestamp": time.time()})
    except Exception as e:
        return jsonify({"pixels": None, "error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, threaded=True)
