#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: run_triposr_wsl.sh <input-image> [output-dir]"
  exit 1
fi

INPUT_IMAGE="$1"
OUTPUT_DIR="${2:-/mnt/c/Users/Sunny/OneDrive/Documents/patent-labs/triposr-output}"
REPO_ROOT="/mnt/c/Users/Sunny/OneDrive/Documents/patent-labs/tools/TripoSR"
VENV_DIR="$REPO_ROOT/.venv-triposr"

mkdir -p "$OUTPUT_DIR"
cd "$REPO_ROOT"
source "$VENV_DIR/bin/activate"

python run.py "$INPUT_IMAGE" \
  --device cuda:0 \
  --output-dir "$OUTPUT_DIR" \
  --model-save-format glb \
  --mc-resolution 64 \
  --chunk-size 2048
