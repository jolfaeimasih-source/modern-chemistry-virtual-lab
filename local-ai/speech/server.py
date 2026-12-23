from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
WHISPER_DIR = Path(os.getenv("VOICE_WHISPER_MODEL_DIR", MODELS / "whisper-base"))
PIPER_MODEL = Path(os.getenv("VOICE_PIPER_MODEL", MODELS / "fa_IR-amir-medium.onnx"))
MAX_AUDIO_BYTES = int(os.getenv("VOICE_MAX_AUDIO_BYTES", str(15 * 1024 * 1024)))
MAX_TEXT_CHARS = 4096

app = FastAPI(title="Modern Shimi Persian Speech Service", version="0.1.0")
_whisper = None
_whisper_lock = threading.Lock()


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_CHARS)


def load_whisper():
    global _whisper
    if _whisper is None:
        with _whisper_lock:
            if _whisper is None:
                if not (WHISPER_DIR / "model.bin").exists():
                    raise RuntimeError("Whisper model is missing. Run download-speech-models.ps1 first.")
                from faster_whisper import WhisperModel

                _whisper = WhisperModel(
                    str(WHISPER_DIR),
                    device="cpu",
                    compute_type=os.getenv("VOICE_WHISPER_COMPUTE_TYPE", "int8"),
                    cpu_threads=int(os.getenv("VOICE_CPU_THREADS", str(max(1, (os.cpu_count() or 4) - 1)))),
                )
    return _whisper


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "persian-speech",
        "asr": {"engine": "faster-whisper", "model_ready": (WHISPER_DIR / "model.bin").exists()},
        "tts": {"engine": "piper", "model_ready": PIPER_MODEL.exists(), "voice": "fa_IR-amir-medium"},
    }


@app.post("/v1/audio/transcriptions")
async def transcribe(file: UploadFile = File(...)):
    payload = await file.read(MAX_AUDIO_BYTES + 1)
    if not payload:
        raise HTTPException(status_code=400, detail="Audio file is empty.")
    if len(payload) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio exceeds the 15 MB upload limit.")

    suffix = Path(file.filename or "recording.webm").suffix.lower()
    if suffix not in {".wav", ".webm", ".mp3", ".m4a", ".mp4", ".ogg", ".flac"}:
        suffix = ".audio"

    try:
        model = load_whisper()
        with tempfile.TemporaryDirectory(prefix="modern-shimi-asr-") as temp_dir:
            audio_path = Path(temp_dir) / f"input{suffix}"
            audio_path.write_bytes(payload)
            segments, info = model.transcribe(
                str(audio_path),
                language="fa",
                beam_size=3,
                vad_filter=True,
                condition_on_previous_text=False,
                initial_prompt="گفتار فارسی ایران. واژگان تخصصی شیمی، آزمایشگاه، مواد، تجهیزات، سفارش و حسابداری.",
            )
            text = " ".join(segment.text.strip() for segment in segments).strip()
            return {"text": text, "language": info.language, "duration": info.duration}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Audio transcription failed: {type(exc).__name__}") from exc


@app.post("/v1/audio/speech")
def synthesize(request: SpeechRequest):
    if not PIPER_MODEL.exists():
        raise HTTPException(status_code=503, detail="Persian Piper voice is missing. Run download-speech-models.ps1 first.")
    executable = shutil.which("piper")
    if not executable:
        raise HTTPException(status_code=503, detail="Piper executable is not installed. Run install-speech.ps1 first.")

    with tempfile.TemporaryDirectory(prefix="modern-shimi-tts-") as temp_dir:
        output_path = Path(temp_dir) / "speech.wav"
        try:
            result = subprocess.run(
                [executable, "--model", str(PIPER_MODEL), "--output_file", str(output_path)],
                input=request.text,
                text=True,
                capture_output=True,
                timeout=120,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise HTTPException(status_code=504, detail="Speech generation timed out.") from exc
        if result.returncode != 0 or not output_path.exists():
            raise HTTPException(status_code=502, detail="Persian speech generation failed.")
        return Response(output_path.read_bytes(), media_type="audio/wav", headers={"Content-Disposition": 'inline; filename="modern-shimi-response.wav"'})


@app.get("/")
def root():
    return {"service": "Modern Shimi Persian Speech Service", "health": "/health"}
