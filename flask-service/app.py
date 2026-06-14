# ThermalEye Flask Detection Microservice
# Install: pip install flask ultralytics opencv-python pillow
#
# Usage: python app.py
# Runs on port 5001
#
# FUTURE PHASE: swap "yolov8n.pt" with custom thermal model weights:
#   model = YOLO("thermal_model.pt")
# That single line change is the only thing needed.

from flask import Flask, request, jsonify
import base64
import io

app = Flask(__name__)

# Lazy-load model so import errors don't crash startup
model = None

def get_model():
    global model
    if model is None:
        try:
            from ultralytics import YOLO
            model = YOLO("yolov8n.pt")
        except ImportError:
            raise RuntimeError("ultralytics not installed. Run: pip install ultralytics opencv-python pillow")
    return model


@app.route("/api/detect", methods=["POST"])
def detect():
    data = request.json
    if not data or "image" not in data:
        return jsonify({"error": "Missing image field", "detections": []}), 400

    try:
        import numpy as np
        from PIL import Image

        img_data = base64.b64decode(data["image"])
        image = Image.open(io.BytesIO(img_data)).convert("RGB")
        frame = np.array(image)

        yolo = get_model()
        results = yolo(frame, verbose=False)[0]
        detections = []

        for box in results.boxes:
            cls = int(box.cls[0])
            label = yolo.names[cls]
            if label != "person":
                continue  # Filter to persons only
            conf = float(box.conf[0])
            x1, y1, x2, y2 = map(int, box.xyxy[0])
            detections.append({
                "bbox": [x1, y1, x2 - x1, y2 - y1],
                "confidence": round(conf, 4),
                "label": "person"
            })

        return jsonify({"detections": detections})

    except Exception as e:
        return jsonify({"error": str(e), "detections": []}), 500


@app.route("/healthz", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    print("ThermalEye Flask Detection Service starting on port 5001...")
    print("Install dependencies: pip install flask ultralytics opencv-python pillow")
    app.run(port=5001, debug=False)
