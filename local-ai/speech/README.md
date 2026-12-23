# Persian speech service

Offline Persian speech input/output alongside the existing local Qwen model.

- ASR: faster-whisper, multilingual base, CPU int8, forced Persian language tag fa.
- TTS: Piper fa_IR-amir-medium.
- Service bind: 127.0.0.1:8765 only.
- Model files: local-ai/models (ignored by Git).
- One-step Windows setup: `local-ai/scripts/setup-voice.ps1`.

Run from the repository root in PowerShell:
```powershell
Set-ExecutionPolicy -Scope Process Bypass -Force
.\local-ai\scripts\setup-voice.ps1
```

The installer creates a Python virtual environment, installs dependencies, downloads the ASR model and Persian voice, starts the service and checks its health. Re-run it after an interrupted download to resume missing assets. Runtime inference is local; first-time installation needs internet.

The existing Ollama/Qwen model is reused and is not downloaded again. The Next.js voice routes require an authenticated administrator. Audio is temporary and not stored in Supabase. Never expose port 8765 publicly.

Licensing: faster-whisper is MIT. Piper runtime is GPL-3.0-or-later. The Persian voice model has its own separate model card and licensing information; retain MODEL_CARD beside the voice files.
