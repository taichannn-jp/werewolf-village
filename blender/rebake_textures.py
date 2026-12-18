"""テクスチャだけ焼き直す（GLBは触らない。外部テクスチャ参照のまま差し替わる）。

Run with:
  ~/workspace/world-history-london1675/tools/blender/blender --background --python blender/rebake_textures.py

Outputs: assets/textures/*.png (512px)。webp化とb64化は tools/convert_textures.py。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_assets

build_assets.bake_all_textures(size=512, force=True)
print("[rebake_textures] done")
