import json
import threading
import time
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
import redis
import requests
from requests.adapters import HTTPAdapter
from urllib3 import Retry

from config import (
    BACKEND_JWT_TOKEN,
    BACKEND_URL,
    COOLDOWN_SECONDS,
    RECOGNITION_THRESHOLD,
    REDIS_HOST,
    REDIS_PORT,
    RTSP_URL,
)
from face_engine import FaceEngine, face_engine as default_face_engine


def create_placeholder_frame() -> np.ndarray:
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    cv2.putText(
        frame,
        "CAMERA DISCONNECTED - RECONNECTING...",
        (40, 240),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (0, 0, 255),
        2,
    )
    return frame


class LiveCeremonyManager:
    """Manages all background resources used only during the live convocation ceremony."""

    def __init__(
        self,
        face_engine: FaceEngine = default_face_engine,
        redis_host: str = REDIS_HOST,
        redis_port: int = REDIS_PORT,
        backend_url: str = BACKEND_URL,
        backend_jwt_token: str = BACKEND_JWT_TOKEN,
        rtsp_url=RTSP_URL,
        recognition_threshold: float = RECOGNITION_THRESHOLD,
        cooldown_seconds: float = COOLDOWN_SECONDS,
    ):
        self.face_engine = face_engine
        self.redis_host = redis_host
        self.redis_port = redis_port
        self.backend_url = backend_url.rstrip("/")
        token = backend_jwt_token.strip()
        if token.lower().startswith("bearer "):
            token = token[7:].strip()
        self.backend_jwt_token = token
        self.rtsp_url = rtsp_url
        self.recognition_threshold = recognition_threshold
        self.cooldown_seconds = cooldown_seconds

        self.database_students: Dict[str, np.ndarray] = {}
        self._students_lock = threading.Lock()

        self.latest_frame: Optional[np.ndarray] = None
        self.display_boxes: List[Tuple[np.ndarray, str, Tuple[int, int, int]]] = []
        self._frame_lock = threading.Lock()

        self.last_announced_id: Optional[str] = None
        self.last_detection_time: float = 0.0

        self.is_running: bool = False
        self._redis_publisher: Optional[redis.Redis] = None
        self._pubsub = None
        self._threads: List[threading.Thread] = []

    @property
    def loaded_embeddings_count(self) -> int:
        with self._students_lock:
            return len(self.database_students)

    def get_startup_embeddings(self) -> None:
        retry_strategy = Retry(
            total=5,
            backoff_factor=2,
            status_forcelist=[429, 500, 502, 503, 504],
            allowed_methods=["GET"],
        )

        adapter = HTTPAdapter(max_retries=retry_strategy)
        http = requests.Session()
        http.mount("http://", adapter)
        http.mount("https://", adapter)

        endpoint = f"{self.backend_url}/api/students/active-embeddings"
        print(f"Attempting to fetch initial embeddings from {endpoint}...")

        headers = {}
        if self.backend_jwt_token:
            headers["Authorization"] = f"Bearer {self.backend_jwt_token}"
        else:
            print(
                "[AUTH WARNING] BACKEND_JWT_TOKEN is not set; sending unauthenticated request."
            )

        try:
            response = http.get(endpoint, headers=headers, timeout=10)
            response.raise_for_status()

            data = response.json()
            print(f"Successfully loaded {len(data)} student records from Spring Boot.")

            loaded_count = 0
            new_cache: Dict[str, np.ndarray] = {}
            for item in data:
                name = item.get("studentName")
                raw_emb = item.get("embedding")

                if not name or not raw_emb:
                    continue

                emb_array = np.array(raw_emb, dtype=np.float32)

                # Enforce 512-dimension check to prevent matrix alignment crashes
                if emb_array.shape != (512,):
                    print(
                        f"[SYNC WARNING] Skipping {name}: vector shape {emb_array.shape} != (512,)"
                    )
                    continue

                # Pre-normalize (L2 norm) so similarity checks are pure dot products (np.dot)
                norm = np.linalg.norm(emb_array)
                if norm > 0:
                    new_cache[name] = emb_array / norm
                    loaded_count += 1

            with self._students_lock:
                self.database_students = new_cache

            print(
                f"Successfully synchronized {loaded_count} active student embeddings into RAM."
            )

        except requests.exceptions.RequestException as e:
            print(f"[FATAL] Could not retrieve embeddings from backend: {e}")
            raise RuntimeError(
                "Computer vision worker cannot start live mode without student database."
            ) from e
        finally:
            http.close()

    def _redis_subscriber(self) -> None:
        try:
            r = redis.Redis(
                host=self.redis_host, port=self.redis_port, decode_responses=True
            )
            pubsub = r.pubsub()
            self._pubsub = pubsub
            pubsub.subscribe("student_updates")
            print("Redis background subscriber listening for live updates...")

            for message in pubsub.listen():
                if not self.is_running:
                    break
                if message["type"] == "message":
                    try:
                        data = json.loads(message["data"])
                        student_name = data["name"]
                        new_embedding = np.array(data["embedding"], dtype=np.float32)

                        if new_embedding.shape != (512,):
                            print(
                                f"[LIVE UPDATE ERROR] Invalid embedding shape for {student_name}: "
                                f"{new_embedding.shape}. Expected (512,)."
                            )
                            continue

                        norm = np.linalg.norm(new_embedding)
                        if norm == 0:
                            continue

                        with self._students_lock:
                            self.database_students[student_name] = new_embedding / norm

                        print(f"[LIVE UPDATE] Added to RAM cache: {student_name}")
                    except Exception as e:
                        print(f"[LIVE UPDATE ERROR] {e}")
        except Exception as e:
            if self.is_running:
                print(
                    f"[REDIS WARNING] Redis subscriber unavailable "
                    f"({self.redis_host}:{self.redis_port}): {e}"
                )

    def _camera_reader(self) -> None:
        cap = cv2.VideoCapture(self.rtsp_url)

        try:
            while self.is_running:
                ret, frame = cap.read()
                if not ret:
                    with self._frame_lock:
                        self.latest_frame = None
                    cap.release()
                    time.sleep(1)
                    if not self.is_running:
                        break
                    cap = cv2.VideoCapture(self.rtsp_url)
                    continue

                with self._frame_lock:
                    self.latest_frame = frame.copy()
        finally:
            cap.release()

    def _ai_inference_worker(self) -> None:
        while self.is_running:
            frame_to_process = None
            with self._frame_lock:
                if self.latest_frame is not None:
                    # Reduce resolution by 50% on both axes for faster detection
                    frame_to_process = cv2.resize(
                        self.latest_frame, (0, 0), fx=0.5, fy=0.5
                    )

            if frame_to_process is None:
                time.sleep(0.5)
                continue

            faces = self.face_engine.detect_faces(frame_to_process)
            current_time = time.time()
            new_boxes = []

            with self._students_lock:
                students_snapshot = list(self.database_students.items())

            for face in faces:
                # Scale bounding box back to original frame size (2x)
                bbox = (face.bbox * 2).astype(int)
                live_embedding = self.face_engine.normalize_embedding(face.embedding)

                best_match_name = "Unknown Graduate"
                highest_score = 0.0

                for name, db_embedding in students_snapshot:
                    similarity = float(np.dot(live_embedding, db_embedding))
                    if similarity > highest_score:
                        highest_score = similarity
                        best_match_name = name

                if highest_score >= self.recognition_threshold:
                    display_text = f"{best_match_name} ({highest_score:.2f})"
                    box_color = (0, 255, 0)

                    if (best_match_name != self.last_announced_id) or (
                        current_time - self.last_detection_time > self.cooldown_seconds
                    ):
                        try:
                            if self._redis_publisher is not None:
                                self._redis_publisher.publish(
                                    "face_matched",
                                    json.dumps(
                                        {
                                            "studentId": best_match_name,
                                            "confidence": highest_score,
                                        }
                                    ),
                                )
                            self.last_announced_id = best_match_name
                            self.last_detection_time = current_time
                        except Exception as e:
                            print(f"Redis publish error: {e}")
                else:
                    display_text = f"Unknown ({highest_score:.2f})"
                    box_color = (0, 0, 255)

                new_boxes.append((bbox, display_text, box_color))

            with self._frame_lock:
                self.display_boxes = new_boxes

            time.sleep(0.08)

    def generate_frames(self):
        """Streams at ~30 FPS with overlaid bounding boxes."""
        while self.is_running:
            frame = None
            current_boxes = []

            with self._frame_lock:
                if self.latest_frame is not None:
                    frame = self.latest_frame.copy()
                    current_boxes = list(self.display_boxes)

            if frame is None:
                placeholder = create_placeholder_frame()
                ret, buffer = cv2.imencode(
                    ".jpg", placeholder, [int(cv2.IMWRITE_JPEG_QUALITY), 70]
                )
                if ret:
                    yield (
                        b"--frame\r\n"
                        b"Content-Type: image/jpeg\r\n\r\n"
                        + buffer.tobytes()
                        + b"\r\n"
                    )
                time.sleep(0.5)
                continue

            for bbox, text, color in current_boxes:
                cv2.rectangle(frame, (bbox[0], bbox[1]), (bbox[2], bbox[3]), color, 2)
                cv2.putText(
                    frame,
                    text,
                    (bbox[0], bbox[1] - 10),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6,
                    color,
                    2,
                )

            cv2.putText(
                frame,
                "LIVE: Convocation Stage",
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 255, 0),
                2,
            )

            ret, buffer = cv2.imencode(
                ".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 70]
            )
            if ret:
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n\r\n"
                    + buffer.tobytes()
                    + b"\r\n"
                )

            time.sleep(0.033)

    def start(self) -> None:
        if self.is_running:
            return

        self.face_engine.load()
        self.get_startup_embeddings()

        self._redis_publisher = redis.Redis(
            host=self.redis_host, port=self.redis_port, decode_responses=True
        )
        self.is_running = True

        self._threads = [
            threading.Thread(target=self._redis_subscriber, daemon=True, name="redis-subscriber"),
            threading.Thread(target=self._camera_reader, daemon=True, name="camera-reader"),
            threading.Thread(target=self._ai_inference_worker, daemon=True, name="ai-inference"),
        ]
        for thread in self._threads:
            thread.start()

    def stop(self) -> None:
        self.is_running = False

        if self._pubsub is not None:
            try:
                self._pubsub.close()
            except Exception:
                pass
            self._pubsub = None

        if self._redis_publisher is not None:
            try:
                self._redis_publisher.close()
            except Exception:
                pass
            self._redis_publisher = None

        for thread in self._threads:
            thread.join(timeout=2.0)
        self._threads.clear()


live_worker = LiveCeremonyManager()
