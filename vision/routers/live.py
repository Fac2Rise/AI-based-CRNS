from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from services.live_worker import live_worker

router = APIRouter(tags=["Live Convocation Ceremony"])


@router.get("/video_feed")
def video_feed():
    return StreamingResponse(
        live_worker.generate_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )
