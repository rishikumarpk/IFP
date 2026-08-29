# ThermalEye Flask Detection Microservice
# Install: pip install -r requirements.txt
#
# Usage: python app.py
# Runs on port 5001

from flask import Flask, request, jsonify
import base64
import io
import os

app = Flask(__name__)

MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "best.pt")

# Lazy-load model so import errors don't crash startup
model = None

def get_model():
    global model
    if model is None:
        try:
            import torch
            # best.pt is a YOLOv5-format checkpoint (not YOLOv8/ultralytics-compatible).
            # PyTorch >=2.6 defaults torch.load to weights_only=True, which refuses to
            # unpickle the YOLOv5 model classes. We trust this checkpoint (our own
            # trained weights), so relax that default for this load only.
            _torch_load = torch.load
            def _load_full(*args, **kwargs):
                kwargs.setdefault("weights_only", False)
                return _torch_load(*args, **kwargs)
            torch.load = _load_full

            import yolov5
            model = yolov5.load(MODEL_PATH)

            torch.load = _torch_load
        except ImportError:
            raise RuntimeError("yolov5 not installed. Run: pip install yolov5 opencv-python pillow")
    return model


@app.route("/api/detect", methods=["POST"])
def detect():
    data = request.json
    if not data or "image" not in data:
        return jsonify({"error": "Missing image field", "detections": []}), 400

    try:
        from PIL import Image

        img_data = base64.b64decode(data["image"])
        image = Image.open(io.BytesIO(img_data)).convert("RGB")

        yolo = get_model()
        results = yolo(image)
        detections = []

        for *box, conf, cls in results.xyxy[0].tolist():
            label = yolo.names[int(cls)]
            if label != "person":
                continue  # Filter to persons only
            x1, y1, x2, y2 = map(int, box)
            detections.append({
                "bbox": [x1, y1, x2 - x1, y2 - y1],
                "confidence": round(float(conf), 4),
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
    print("Install dependencies: pip install -r requirements.txt")
    app.run(port=5001, debug=False)
