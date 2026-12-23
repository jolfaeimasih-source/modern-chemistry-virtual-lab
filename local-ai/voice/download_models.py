from pathlib import Path
from huggingface_hub import hf_hub_download
from faster_whisper import WhisperModel
import os

root = Path(__file__).resolve().parents[1]
models = root / "models"
whisper_name = os.getenv("VOICE_STT_MODEL", "base")
whisper_dir = models / "whisper"
tts_dir = models / "persian-tts"
whisper_dir.mkdir(parents=True, exist_ok=True)
tts_dir.mkdir(parents=True, exist_ok=True)

print(f"Downloading multilingual Whisper model: {whisper_name} (CPU int8)")
WhisperModel(
    whisper_name,
    device="cpu",
    compute_type="int8",
    download_root=str(whisper_dir),
)
print("Whisper model is ready.")

print("Downloading Persian TTS model files (CC-BY-4.0; attribution required).")
files = [
    ("onnx/model.onnx", "model.onnx"),
    ("config.json", "config.json"),
    ("speakers.json", "speakers.json"),
    ("symbols.json", "symbols.json"),
]
for repo_path, local_name in files:
    path = hf_hub_download(
        repo_id="alifthi/persian-TTS",
        filename=repo_path,
        local_dir=str(tts_dir),
    )
    source = Path(path)
    destination = tts_dir / local_name
    if source != destination:
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(source.read_bytes())
print(f"Persian TTS files downloaded to: {tts_dir}")
print("Check that the Piper runtime accepts this model/config pair before enabling speech output.")
