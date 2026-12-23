# Persian speech service

This service adds offline Persian speech input/output alongside the existing Qwen model in Ollama.

- ASR: faster-whisper, multilingual `base`, CPU `int8`, Persian forced language tag `fa`.
- TTS: Piper `fa_IR-amir-medium` voice.
- Bind address: `127.0.0.1:8765` only.
- Endpoints: `GET /health`, `POST /v1/audio/transcriptions`, `POST /v1/audio/speech`.
- Model files are stored under `local-ai/models` and are never committed.

The first setup requires internet to install Python packages and download model files. Runtime inference is local/offline. Whisper's multilingual model supports Persian; the Piper amir voice card identifies Persian (Iran), medium quality, and CC0 dataset.

This is the first functional baseline, not a final voice-quality claim. Test with real Iranian Persian accents, technical vocabulary, room noise, and the actual Windows CPU before selecting a larger ASR model or replacing the voice. The TTS engine is replaceable through the adapter boundary.

## Windows

From the repository root:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\local-ai\scripts\install-speech.ps1
.\local-ai\scripts\download-speech-models.ps1
.\local-ai\scripts\start-speech.ps1
Invoke-RestMethod http://127.0.0.1:8765/health
```

To stop:

```powershell
.\local-ai\scripts\stop-speech.ps1
```

## Privacy and security

The service listens only on loopback. Audio is held in temporary files and removed after each request; it is not written to Supabase or retained as conversation history. The Next.js voice route requires an authenticated administrator in this initial admin-only preview. Never expose port 8765 to the public internet.
