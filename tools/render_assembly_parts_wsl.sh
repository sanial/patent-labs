#!/usr/bin/env bash
set -euo pipefail

ROOT="/mnt/c/Users/Sunny/OneDrive/Documents/patent-labs"
TRI="$ROOT/tools/TripoSR"
IN="$ROOT/triposr-inputs/assembly"
OUT="$ROOT/triposr-output/assembly-parts"
PUBLIC_OUT="$ROOT/public/triposr-assembly"

mkdir -p "$IN" "$OUT" "$PUBLIC_OUT"
cd "$TRI"
source .venv-triposr/bin/activate

required_inputs=(
  "planter.png"
  "detection_module.png"
  "excitation_module.png"
  "microcontroller.png"
)

for image in "${required_inputs[@]}"; do
  if [[ ! -f "$IN/$image" ]]; then
    echo "missing required input image: $IN/$image" >&2
    exit 1
  fi
done

echo "Using existing assembly inputs from $IN"

for name in planter detection_module excitation_module microcontroller; do
  target="$OUT/$name"
  mkdir -p "$target"
  python run.py "$IN/$name.png" \
    --device cuda:0 \
    --output-dir "$target" \
    --model-save-format glb \
    --mc-resolution 64 \
    --chunk-size 2048 \
    --no-remove-bg

  if [[ -f "$target/0/mesh.glb" ]]; then
    cp "$target/0/mesh.glb" "$PUBLIC_OUT/$name.glb"
    echo "finished:$name"
  else
    echo "missing output for $name" >&2
    exit 1
  fi
done

echo "Assembly assets ready in $PUBLIC_OUT"