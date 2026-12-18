#!/usr/bin/env python3
"""焼き直したテクスチャPNGを webp + .webp.b64 に変換する（公開版の配信形式）。

使い方: python3 tools/convert_textures.py
assets/textures/*.png を変換し、PNGは削除する（optimize_assets.py と同じ流儀）。
"""
import base64
import glob
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TEXTURES = os.path.join(ROOT, "assets", "textures")
QUALITY = {"albedo": 86, "normal": 82, "roughness": 85}


def quality_for(name):
    for kind, q in QUALITY.items():
        if name.endswith(kind):
            return q
    return 86


def main():
    total_webp = 0
    total_b64 = 0
    for png_path in sorted(glob.glob(os.path.join(TEXTURES, "*.png"))):
        name = os.path.splitext(os.path.basename(png_path))[0]
        img = Image.open(png_path).convert("RGB")
        # albedoは512px維持、normal/roughnessは256pxへ縮小して容量を抑える
        if name.endswith(("normal", "roughness")) and img.size[0] > 256:
            img = img.resize((256, 256), Image.LANCZOS)
        webp_path = os.path.join(TEXTURES, f"{name}.webp")
        img.save(webp_path, quality=quality_for(name), method=6)
        with open(webp_path, "rb") as f:
            data = f.read()
        b64 = base64.b64encode(data)
        with open(webp_path + ".b64", "wb") as f:
            f.write(b64)
        total_webp += len(data)
        total_b64 += len(b64)
        print(f"{name}: {img.size[0]}x{img.size[1]} webp {len(data)//1024}KB b64 {len(b64)//1024}KB")
        os.remove(png_path)
    print(f"total webp {total_webp//1024}KB / b64 {total_b64//1024}KB")


if __name__ == "__main__":
    main()
