import json
import sys
import time

import os

# Point to the CUDA and cuDNN bin folders on Windows if present
for dll_dir in (
    r"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v12.8\bin",
    r"C:\Program Files\NVIDIA\CUDNN\v9.27\bin\12.9\x64",
):
    if hasattr(os, "add_dll_directory") and os.path.isdir(dll_dir):
        os.add_dll_directory(dll_dir)

# Import ONNX Runtime ONLY AFTER the directories are added
import onnxruntime as ort

print("Device:", ort.get_device())
print("Available Providers:", ort.get_available_providers())

import cv2
import numpy as np
import redis
import threading

import requests
import uvicorn
from fastapi import FastAPI, HTTPException, status, UploadFile, File

from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from insightface.app import FaceAnalysis
from requests.adapters import HTTPAdapter
from urllib3 import Retry

REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))
BACKEND_URL = os.getenv("BACKEND_URL", "http://backend:8080")

RTSP_URL = 0  # In production, replace with "rtsp://user:pass@ip:554/stream" 0 stands for webcam
RECOGNITION_THRESHOLD = 0.45
COOLDOWN_SECONDS = 4.0

database_students = {}
last_announced_id = None
last_detection_time = 0.0

redis_publisher = redis.Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)

fastapi_app = FastAPI()
fastapi_app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

ort.preload_dlls()

face_app = FaceAnalysis(name='buffalo_s', providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
face_app.prepare(ctx_id=-1, det_size=(640, 640))

@fastapi_app.post("/api/students/extract-embedding")
async def extract_embedding(file: UploadFile = File(...)):
    image_bytes = await file.read()
    np_arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if img is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format"
        )

    faces = face_app.get(img)
    if len(faces) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No face detected in reference photo"
        )

    embedding = faces[0].embedding
    norm_embedding = embedding / np.linalg.norm(embedding)

    return {"embedding": norm_embedding.tolist()}


def get_startup_embeddings():

    # This function will plan out a strategy to attach it to a https link via an adapter
    # This strategy is executed when the python container fires up and tries to connect to spring boot api but fails
    # When it fails it will retry based on the specifications described in the strategy below
    retry_strategy = Retry(
        total=5,
        backoff_factor=2,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"]
    )

    # Via the strategy above, we can connect it to the https session through a HTTPAdapter
    adapter = HTTPAdapter(max_retries=retry_strategy)
    http = requests.session()
    http.mount("http://", adapter)
    http.mount("https://", adapter)

    backend_url = "http://localhost:8080/api/students/active-embeddings"

    print(f"Attepting to fetch initial embeddings from {backend_url}...")

    try:

        # Make the request, while the adapter handles the retries based on the details described above
        # The timeout = 10s after the attempt
        # Once an attempt has failed, the system will timeout for 10s, until the next retry is executed.
        response = http.get(backend_url, timeout=10)
        response.raise_for_status()

        # If successful, we take all the JSON response and place it into the variable (data)
        # This is sort of like a local cache where python doesn't have to retrieve from a relational DB where it is slow
        # Instead it acts like cache in memory, for faster identification of faces.
        data = response.json()
        print(f"Successfully loaded {len(data)} student embeddings from Spring Boot.")

        loaded_count = 0
        for item in data:
            name = item.get("studentName")
            raw_emb = item.get("embedding")

            if not raw_emb:
                continue

            emb_array = np.array(raw_emb, dtype=np.float32)

            # Enforce 512-dimension check to prevent matrix alignment crashes
            if emb_array.shape != (512,):
                print(f"[SYNC WARNING] Skipping {name}: vector shape {emb_array.shape} != (512,)")
                continue

            # Pre-normalize (L2 norm) so similarity checks are pure dot products (np.dot)
            norm = np.linalg.norm(emb_array)
            if norm > 0:
                database_students[name] = emb_array / norm
                loaded_count += 1

            print(f"✅ Successfully synchronized {loaded_count} active student embeddings into RAM.")

    except requests.exceptions.RequestException as e:
        print(f"❌ [FATAL] Could not retrieve embeddings from backend: {e}")
        print("Computer vision worker cannot start without student database. Exiting.")
        sys.exit(1)

def redis_subscriber():
    # Subscribes to the student_updates channel in redis.
    # If spring boot publishes a notification, all services subscribed to the channel with receive the information
    try:
        r = redis.Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)
        pubsub = r.pubsub()
        pubsub.subscribe('student_updates')
        print("Redis background subscriber listening for live updates...")

        for message in pubsub.listen():
            if message['type'] == 'message':
                try:
                    data = json.loads(message['data'])
                    student_name = data['name']
                    new_embedding = np.array(data['embedding'], dtype=np.float32)

                    # --- NEW SHAPE CHECK ---
                    if new_embedding.shape != (512,):
                        print(
                            f"[LIVE UPDATE ERROR] Invalid embedding shape for {student_name}: {new_embedding.shape}. Expected (512,).")
                        continue
                    # -----------------------

                    # Update live dictionary atomically
                    database_students[student_name] = new_embedding / np.linalg.norm(new_embedding)
                    print(f"\n[LIVE UPDATE] Added to RAM cache: {student_name}")
                except Exception as e:
                    print(f"[LIVE UPDATE ERROR] {e}")
    except Exception as e:
        print(f"[REDIS WARNING] Redis subscriber unavailable ({REDIS_HOST}:{REDIS_PORT}): {e}")

threading.Thread(target=redis_subscriber, daemon=True).start()

def create_placeholder_frame():

    # Create a placeholder frame with a shape defined below
    # Characterize the frame by placing text on the top of the frame
    # Define the font size, color (green) in this case and the thickness of the text.
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    cv2.putText(frame, "CAMERA DISCONNECTED - RECONNECTING...", (40, 240),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
    return frame

# Global shared variables for threading
latest_frame = None
display_boxes = []  # [(bbox, text, color)]
lock = threading.Lock()
is_running = True

def camera_reader():
    global latest_frame, is_running
    # RTSP_URL is currently set to 0, which is the built-in web camera in laptop
    # Change the URL to an IP address once a camera is purchased.
    cap = cv2.VideoCapture(RTSP_URL) # Video Captue Object

    while is_running:
        # ret indicates true/false
        ret, frame = cap.read()
        if not ret:
            time.sleep(1)
            cap = cv2.VideoCapture(RTSP_URL)
            continue
        with lock:
            # locks to allow only one thread update at a time, preventing race conditions
            # no other threads can read or update the variable
            latest_frame = frame.copy()

    cap.release()

def ai_inference_worker():
    global display_boxes, last_announced_id, last_detection_time, is_running

    while is_running:
        frame_to_process = None
        with lock:
            if latest_frame is not None:
                # Reduce the resolution of the frame by 50% on the x and y axis
                # This helps for faster detection
                frame_to_process = cv2.resize(latest_frame, (0, 0), fx=0.5, fy=0.5)

        if frame_to_process is None:
            time.sleep(1)
            continue

        # Run detection on processed frame
        faces = face_app.get(frame_to_process)
        current_time = time.time()
        new_boxes = []

        for face in faces:
            # Scale coordinates back to original frame size (2x)
            # bbox = bounding box, since coordinates is with 50% image
            # We double the bbox by 2 to get 100% and use integer to remove decimal points
            bbox = (face.bbox * 2).astype(int)
            live_embedding = face.embedding / np.linalg.norm(face.embedding)

            best_match_name = "Unknown Graduate"
            highest_score = 0.0

            for name, db_embedding in database_students.items():
                similarity = np.dot(live_embedding, db_embedding)
                if similarity > highest_score:
                    highest_score = similarity
                    best_match_name = name

            if highest_score >= RECOGNITION_THRESHOLD:
                display_text = f"{best_match_name} ({highest_score:.2f})"
                box_color = (0, 255, 0)

                # Cooldown / Debounce check
                # Prevents spamming the redis channel
                # How? Ensuring a new match is only published if
                # 1. Different student than the last one OR
                # 2. Cooldown period has passed
                if (best_match_name != last_announced_id) or (current_time - last_detection_time > COOLDOWN_SECONDS):
                    try:
                        redis_publisher.publish("face_matched", json.dumps({
                            "studentId": best_match_name,
                            "confidence": float(highest_score)
                        }))
                        last_announced_id = best_match_name
                        last_detection_time = current_time
                    except Exception as e:
                        print(f"Redis publish error: {e}")
            else:
                display_text = f"Unknown ({highest_score:.2f})"
                box_color = (0, 0, 255)

            new_boxes.append((bbox, display_text, box_color))

        # Update current boxes for the stream overlay
        with lock:
            display_boxes = new_boxes

        # Sleep slightly so CPU doesn't spike to 100%
        time.sleep(0.08)

# Start background camera and AI threads
threading.Thread(target=camera_reader, daemon=True).start()
threading.Thread(target=ai_inference_worker, daemon=True).start()

def generate_frames():
    """Streams at full frame rate (25-30 FPS) with overlaid bounding boxes."""
    while True:
        frame = None
        current_boxes = []

        with lock:
            if latest_frame is not None:
                frame = latest_frame.copy()
                current_boxes = list(display_boxes)

        if frame is None:
            time.sleep(0.03)
            continue

        # Draw overlays from background worker
        for bbox, text, color in current_boxes:
            cv2.rectangle(frame, (bbox[0], bbox[1]), (bbox[2], bbox[3]), color, 2)
            cv2.putText(frame, text, (bbox[0], bbox[1] - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

        cv2.putText(frame, "LIVE: Convocation Stage", (20, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)

        ret, buffer = cv2.imencode('.jpg', frame, [int(cv2.IMWRITE_JPEG_QUALITY), 70])
        yield (b'--frame\r\n' b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')

        # Target ~30 FPS streaming
        time.sleep(0.033)

@fastapi_app.get("/video_feed")
def video_feed():
    return StreamingResponse(
        generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )

app = fastapi_app

if __name__ == "__main__":
    print("Starting AI Convocation Vision Worker on http://localhost:8000")
    uvicorn.run(fastapi_app, host="0.0.0.0", port=8000)