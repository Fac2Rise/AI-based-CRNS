import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile, status

from face_engine import face_engine

router = APIRouter(tags=["Pre-Ceremony Embeddings"])


@router.post("/api/students/extract-embedding")
async def extract_embedding(file: UploadFile = File(...)):
    image_bytes = await file.read()
    np_arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if img is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format",
        )

    faces = face_engine.detect_faces(img)
    if len(faces) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No face detected in reference photo",
        )

    norm_embedding = face_engine.normalize_embedding(faces[0].embedding)
    return {"embedding": norm_embedding.tolist()}
