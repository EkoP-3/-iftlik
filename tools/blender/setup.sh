#!/usr/bin/env bash
# Blender 5.3.1'i (Python modülü) kurar ve dener. Tekrar çalıştırmak zararsızdır.
#   bash tools/blender/setup.sh
# Sonra: ~/.blender-env/bin/python tools/blender/build.py
set -euo pipefail
ENV_DIR="${BLENDER_ENV:-$HOME/.blender-env}"
PY="$(command -v python3.13 || true)"
[ -n "$PY" ] || { echo "Python 3.13 gerekli (bpy 5.3 yalnızca onunla çalışır)."; exit 1; }
[ -x "$ENV_DIR/bin/python" ] || "$PY" -m venv "$ENV_DIR"
"$ENV_DIR/bin/pip" install -q --disable-pip-version-check bpy==5.3.1 pillow
"$ENV_DIR/bin/python" - <<'PY'
import os, tempfile, bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_uv_sphere_add()
p = os.path.join(tempfile.mkdtemp(), 'dene.glb')
bpy.ops.export_scene.gltf(filepath=p)
assert os.path.getsize(p) > 1000
print('Blender', bpy.app.version_string, 'hazır; GLB çıktısı çalışıyor.')
PY
