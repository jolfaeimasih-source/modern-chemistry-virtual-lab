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
        print("Downloading multilingual Whisper base model for Persian ASR...")
        snapshot_download(repo_id="Systran/faster-whisper-base", local_dir=str(WHISPER_DIR))
    base = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium"
    for target, filename in [
        (VOICE, "fa_IR-amir-medium.onnx"),
        (VOICE_CONFIG, "fa_IR-amir-medium.onnx.json"),
        (VOICE_CARD, "MODEL_CARD"),
    ]:
        if not target.exists():
            print(f"Downloading Persian voice asset: {filename}")
            urlretrieve(f"{base}/{filename}", target)
    if not (WHISPER_DIR / "model.bin").exists() or not VOICE.exists() or not VOICE_CONFIG.exists() or not VOICE_CARD.exists():
        raise RuntimeError("One or more speech model files are missing.")
    print("Persian speech models are ready in local-ai/models.")


if __name__ == "__main__":
    main()
