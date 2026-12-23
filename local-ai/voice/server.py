from __future__ import annotations

import os
import tempfile
import threading
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from starlette.background import BackgroundTask

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
WHISPER_MODEL = os.getenv("VOICE_STT_MODEL", "base")
WHISPER_DIR = MODELS / "whisper"
TTS_DIR = MODELS / "persian-tts"
TTS_MODEL = Path(os.getenv("PERSIAN_TTS_MODEL", str(TTS_DIR / "model.onnx")))
TTS_CONFIG = Path(os.getenv("PERSIAN_TTS_CONFIG", str(TTS_DIR / "config.json")))
TTS_SPEAKER = os.getenv("PERSIAN_TTS_SPEAKER", "0")
PIPER_BIN = os.getenv("PIPER_EXECUTABLE", "piper")
MAX_AUDIO_BYTES = int(os.getenv("VOICE_MAX_AUDIO_BYTES", str(25 * 1024 * 1024)))

allowed_origins = [
    value.strip()
    for value in os.getenv(
        "VOICE_ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if value.strip()
]

app = FastAPI(title="Modern Shimi Local Voice Gateway", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_stt_model = None
_stt_lock = threading.Lock()
_tts_lock = threading.Lock()


def get_stt():
    global _stt_model
    if _stt_model is None:
        with _stt_lock:
            if _stt_model is None:
                try:
                    from faster_whisper import WhisperModel
                except ImportError as exc:
                    raise HTTPException(503, "Speech recognition dependencies are not installed.") from exc
                WHISPER_DIR.mkdir(parents=True, exist_ok=True)
                try:
                    _stt_model = WhisperModel(
                        WHISPER_MODEL,
                        device="cpu",
                        compute_type="int8",
                        download_root=str(WHISPER_DIR),
                        cpu_threads=max(2, min(os.cpu_count() or 4, 8)),
                    )
                except Exception as exc:
                    raise HTTPException(503, f"Speech model is not ready: {type(exc).__name__}") from exc
    return _stt_model


class SynthesisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    speaker: Optional[str] = None


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "modern-shimi-local-voice",
        "stt": {
            "engine": "faster-whisper",
            "model": WHISPER_MODEL,
            "downloaded": WHISPER_DIR.exists() and any(WHISPER_DIR.iterdir()),
            "language": "fa",
        },
        "tts": {
            "engine": "piper-tts",
            "model_configured": TTS_MODEL.is_file() and TTS_CONFIG.is_file(),
            "model": str(TTS_MODEL),
            "config": str(TTS_CONFIG),
        },
        "bind": "127.0.0.1",
    }


@app.post("/v1/transcribe")
async def transcribe(file: UploadFile = File(...)):
    if not file.content_type or not (
        file.content_type.startswith("audio/")
        or file.content_type in {"application/octet-stream", "video/webm"}
    ):
        raise HTTPException(415, "Upload an audio recording.")
    suffix = Path(file.filename or "recording.webm").suffix[:10] or ".webm"
    data = await file.read(MAX_AUDIO_BYTES + 1)
    if not data:
        raise HTTPException(400, "The audio recording is empty.")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "The audio recording exceeds the configured size limit.")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(prefix="modern-shimi-stt-", suffix=suffix, delete=False) as handle:
            handle.write(data)
            temp_path = handle.name
        model = get_stt()
        segments, info = model.transcribe(
            temp_path,
            language="fa",
            beam_size=3,
            vad_filter=True,
            condition_on_previous_text=False,
        )
        parts = [segment.text.strip() for segment in segments if segment.text.strip()]
        text = " ".join(parts).strip()
        if not text:
            raise HTTPException(422, "No clear Persian speech was detected.")
        return {
            "text": text,
            "language": info.language,
            "language_probability": round(float(info.language_probability or 0), 4),
            "engine": "faster-whisper",
            "model": WHISPER_MODEL,
        }
    finally:
        if temp_path:
            Path(temp_path).unlink(missing_ok=True)


@app.post("/v1/synthesize")
def synthesize(payload: SynthesisRequest):
    text = payload.text.strip()
    if not text:
        raise HTTPException(400, "Text is required.")
    if not TTS_MODEL.is_file() or not TTS_CONFIG.is_file():
        raise HTTPException(
            503,
            "Persian TTS model is not installed. Run local-ai/voice/download-models.ps1.",
        )

    import shutil
    import subprocess

    executable = shutil.which(PIPER_BIN)
    if not executable:
        raise HTTPException(503, "Piper TTS is not installed in the voice environment.")
    output_path = None
    try:
        with tempfile.NamedTemporaryFile(prefix="modern-shimi-tts-", suffix=".wav", delete=False) as handle:
            output_path = Path(handle.name)
        command = [
            executable,
            "--model", str(TTS_MODEL),
            "--config", str(TTS_CONFIG),
            "--output_file", str(output_path),
            "--text", text,
        ]
        speaker = payload.speaker if payload.speaker is not None else TTS_SPEAKER
        if speaker:
            command.extend(["--speaker", str(speaker)])
        with _tts_lock:
            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=120,
                check=False,
                shell=False,
            )
        if result.returncode != 0 or not output_path.is_file() or output_path.stat().st_size < 44:
            detail = (result.stderr or result.stdout or "Piper did not produce audio.")[-800:]
            raise HTTPException(502, f"Persian speech synthesis failed: {detail}")
        return FileResponse(
            output_path,
            media_type="audio/wav",
            filename="modern-shimi-response.wav",
            background=BackgroundTask(lambda: output_path.unlink(missing_ok=True)),
        )
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(504, "Persian speech synthesis timed out.") from exc
    finally:
        # FileResponse owns successful cleanup through its background task.
        pass
