#!/bin/sh
# Run on the Sprite, once: the model runner from npm, and Qwen3 4B (Apache 2.0, about 2.5 GB) from its makers.
set -eu
cd "$(dirname "$0")/.."
npm install --omit=dev --no-audit --no-fund --no-package-lock
mkdir -p "$HOME/models"
[ -s "$HOME/models/granny.gguf" ] || {
  curl -fL --retry 3 -C - -o "$HOME/models/part.gguf" "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/${1:-Qwen3-4B-Q4_K_M.gguf}"
  mv "$HOME/models/part.gguf" "$HOME/models/granny.gguf"
}
ls -la "$HOME/models"
