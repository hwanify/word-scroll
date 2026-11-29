"""Placeholder app icons (replace with real artwork before release).

Run: python3 scripts/make-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"
ACCENT = (47, 91, 255)
CHARGE = (18, 161, 80)
WHITE = (255, 255, 255)
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def bolt(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, fill) -> None:
    pts = [(0.15, -0.5), (-0.25, 0.08), (0.02, 0.08), (-0.12, 0.5), (0.28, -0.1), (0.0, -0.1), (0.15, -0.5)]
    draw.polygon([(cx + x * s, cy + y * s) for x, y in pts], fill=fill)


def icon(size: int, bg, transparent: bool = False) -> Image.Image:
    img = Image.new("RGBA" if transparent else "RGB", (size, size), (0, 0, 0, 0) if transparent else bg)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(BOLD, int(size * 0.42))
    text = "Aa"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    x = (size - w) / 2 - box[0] - size * 0.06
    y = (size - h) / 2 - box[1]
    d.text((x, y), text, font=font, fill=WHITE)
    bolt(d, size * 0.78, size * 0.3, size * 0.3, CHARGE if not transparent else WHITE)
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    icon(1024, ACCENT).save(OUT / "icon.png")
    icon(48, ACCENT).save(OUT / "favicon.png")
    icon(512, ACCENT, transparent=True).save(OUT / "splash-icon.png")
    # Shield (lock screen) icon: shown small by iOS on a light background.
    shield = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
    d = ImageDraw.Draw(shield)
    d.rounded_rectangle((0, 0, 179, 179), radius=40, fill=ACCENT)
    bolt(d, 90, 90, 120, WHITE)
    shield.save(OUT / "shield-icon.png")


if __name__ == "__main__":
    main()
