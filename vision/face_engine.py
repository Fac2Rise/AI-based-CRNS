import os
import threading
from typing import Optional

# Point to the CUDA and cuDNN bin folders on Windows if present
for dll_dir in (
    r"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v12.8\bin",
    r"C:\Program Files\NVIDIA\CUDNN\v9.27\bin\12.9\x64",
):
    if hasattr(os, "add_dll_directory") and os.path.isdir(dll_dir):
        os.add_dll_directory(dll_dir)

# Import ONNX Runtime ONLY AFTER the DLL directories are added
import numpy as np
import onnxruntime as ort
from insightface.app import FaceAnalysis

from config import INSIGHTFACE_CTX_ID, INSIGHTFACE_MODEL

print("Device:", ort.get_device())
print("Available Providers:", ort.get_available_providers())

if hasattr(ort, "preload_dlls"):
    ort.preload_dlls()


class FaceEngine:
    """Thread-safe wrapper around InsightFace's FaceAnalysis model."""

    def __init__(self, model_name: str = INSIGHTFACE_MODEL, ctx_id: int = INSIGHTFACE_CTX_ID):
        self._model_name = model_name
        self._ctx_id = ctx_id
        self._face_app: Optional[FaceAnalysis] = None
        self._lock = threading.Lock()

    def load(self) -> None:
        with self._lock:
            if self._face_app is None:
                app = FaceAnalysis(
                    name=self._model_name,
                    providers=["CUDAExecutionProvider", "CPUExecutionProvider"],
                )
                app.prepare(ctx_id=self._ctx_id, det_size=(640, 640))
                self._face_app = app

    def detect_faces(self, img: np.ndarray):
        if self._face_app is None:
            self.load()
        with self._lock:
            return self._face_app.get(img)

    @staticmethod
    def normalize_embedding(embedding: np.ndarray) -> np.ndarray:
        emb = np.asarray(embedding, dtype=np.float32)
        norm = np.linalg.norm(emb)
        if norm == 0:
            raise ValueError("Cannot normalize zero-norm face embedding")
        return emb / norm


face_engine = FaceEngine()
