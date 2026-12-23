from pathlib import Path
from urllib.request import urlretrieve

from huggingface_hub import snapshot_download

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
WHISPER_DIR = MODELS / "whisper-base"
VOICE = MODELS / "fa_IR-amir-medium.onnx"
VOICE_CONFIG = MODELS / "fa_IR-amir-medium.onnx.json"
VOICE_CARD = MODELS / "fa_IR-amir-medium.MODEL_CARD"

def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    if not (WHISPER_DIR / "model.bin").exists():
        print("Downloading multilingual Whisper base model (offline Persian ASR)...")
        snapshot_download(
            repo_id="Systran/faster-whisper-base",
            local_dir=str(WHISPER_DIR),
        )
    base = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium"
    if not VOICE.exists():
        print("Downloading Persian Piper amir-medium voice...")
        urlretrieve(f"{base}/fa_IR-amir-medium.onnx", VOICE)
    if not VOICE_CONFIG.exists():
        urlretrieve(f"{base}/fa_IR-amir-medium.onnx.json", VOICE_CONFIG)
    if not VOICE_CARD.exists():
        urlretrieve(f"{base}/MODEL_CARD", VOICE_CARD)
    print("Speech models are ready in local-ai/models.")

if __name__ == "__main__":
    main()
