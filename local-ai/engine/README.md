# Engine

This project uses [Ollama](https://github.com/ollama/ollama) as an external local inference engine instead of vendoring its source. Ollama source is available under the MIT license. Install it with `../scripts/install.ps1`; launch it with `../scripts/start-engine.ps1`.

The local model data path is configured to `local-ai/models` through `OLLAMA_MODELS` when the project starts its own server. If another Ollama server already owns port 11434, stop it first to avoid using a different model directory.
