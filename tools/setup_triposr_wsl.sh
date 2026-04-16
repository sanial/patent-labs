#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="/mnt/c/Users/Sunny/OneDrive/Documents/patent-labs/tools/TripoSR"
VENV_DIR="$REPO_ROOT/.venv-triposr"

cd "$REPO_ROOT"

python3 -m pip install --user --upgrade pip setuptools wheel virtualenv
python3 -m virtualenv "$VENV_DIR"
source "$VENV_DIR/bin/activate"

python -m pip install --upgrade pip setuptools wheel
python -m pip install 'numpy<2'
python -m pip install --index-url https://download.pytorch.org/whl/cu121 torch torchvision torchaudio
python -m pip install \
  omegaconf==2.3.0 \
  Pillow==10.1.0 \
  einops==0.7.0 \
  transformers==4.35.0 \
  trimesh==4.0.5 \
  rembg \
  onnxruntime \
  huggingface-hub \
  'imageio[ffmpeg]' \
  xatlas==0.0.9 \
  moderngl==5.10.0 \
  gradio==4.44.1
if ! python -m pip install git+https://github.com/tatsy/torchmcubes.git; then
  echo "torchmcubes build failed; continuing with the slower skimage fallback."
fi

echo "TripoSR environment ready at $VENV_DIR"
python - <<'PY'
import torch
print('torch_version=', torch.__version__)
print('cuda_available=', torch.cuda.is_available())
print('cuda_version=', torch.version.cuda)
PY
