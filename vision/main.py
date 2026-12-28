from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import APP_MODE
from face_engine import face_engine
from routers import embeddings

live_worker = None
if APP_MODE == "live":
    from routers import live
    from services.live_worker import live_worker


@asynccontextmanager
async def lifespan(_app: FastAPI):
    print(f"Starting Vision Service in '{APP_MODE}' mode...")
    face_engine.load()

    if APP_MODE == "live" and live_worker is not None:
        live_worker.start()

    try:
        yield
    finally:
        if APP_MODE == "live" and live_worker is not None:
            live_worker.stop()


fastapi_app = FastAPI(
    title=f"AI Convocation Vision Service ({APP_MODE})",
    lifespan=lifespan,
)
fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

fastapi_app.include_router(embeddings.router)
if APP_MODE == "live":
    fastapi_app.include_router(live.router)


@fastapi_app.get("/health", tags=["System"])
def health():
    payload = {"status": "ok", "mode": APP_MODE}
    if APP_MODE == "live" and live_worker is not None:
        payload["live_running"] = live_worker.is_running
        payload["loaded_embeddings"] = live_worker.loaded_embeddings_count
    return payload


app = fastapi_app

if __name__ == "__main__":
    print(f"Starting AI Convocation Vision Worker ({APP_MODE}) on http://localhost:8000")
    uvicorn.run(fastapi_app, host="0.0.0.0", port=8000)
