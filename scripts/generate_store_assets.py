#!/usr/bin/env python3
"""Generate the Play Store graphic assets from the app's own brand source.

The background is the launcher icon's gradient (#5B3BD6 -> #2F1A86, from
androidApp/src/main/res/drawable/ic_launcher_background.xml) and the mark is docs/logo/logo-512.png.
The feature graphic also shows the Home screen from that locale's phone screenshots, so capture
those first (docs/demo/store-screenshots.mjs). Re-run this after the logo, the brand colors or the
screenshots change (needs Pillow: pip install pillow).

Outputs, for each locale in LOCALES:
  store-listing/<locale>/images/icon.png            (512x512 hi-res icon, full-bleed square)
  store-listing/<locale>/images/featureGraphic.png  (1024x500 feature graphic)
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
LOGO = REPO_ROOT / "docs" / "logo" / "logo-512.png"
LISTING = REPO_ROOT / "store-listing"

GRADIENT_START = (0x5B, 0x3B, 0xD6)
GRADIENT_END = (0x2F, 0x1A, 0x86)
CORAL = (0xFF, 0x6A, 0x3D)
LAVENDER = (0xDC, 0xD3, 0xF7)
SUPERSAMPLE = 4

LOCALES = {
    "en-US": {"tagline": ["Scan Portuguese invoices", "straight into Google Sheets"], "pill": "No typing. No server."},
    "pt-PT": {"tagline": ["Digitalize faturas portuguesas", "direto para o Google Sheets"], "pill": "Sem escrever. Sem servidor."},
}


def diagonal_gradient(width: int, height: int) -> Image.Image:
    """Top-left to bottom-right linear gradient, like the launcher background's 0,0 -> 108,108."""
    small = Image.new("RGB", (64, 64))
    pixels = small.load()
    for y in range(64):
        for x in range(64):
            t = (x + y) / 126
            pixels[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(GRADIENT_START, GRADIENT_END))
    return small.resize((width, height), Image.BICUBIC)


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(f"/System/Library/Fonts/Supplemental/{name}.ttf", size)


def generate_icon(out_dir: Path) -> None:
    # Google Play applies its own corner mask, so the icon is a full square: the logo's rounded
    # tile is laid over the same gradient, which fills the corners it leaves transparent.
    icon = diagonal_gradient(512, 512).convert("RGBA")
    icon.alpha_composite(Image.open(LOGO).convert("RGBA").resize((512, 512), Image.LANCZOS))
    path = out_dir / "icon.png"
    icon.convert("RGB").save(path)
    print(f"wrote {path}")


def phone(screenshot: Path, width: int) -> Image.Image:
    """The screenshot in a rounded dark bezel, `width` px wide."""
    shot = Image.open(screenshot).convert("RGB")
    bezel = round(width * 0.035)
    inner_w = width - 2 * bezel
    inner = shot.resize((inner_w, round(shot.height * inner_w / shot.width)), Image.LANCZOS)
    frame = Image.new("RGBA", (width, inner.height + 2 * bezel), (0, 0, 0, 0))
    ImageDraw.Draw(frame).rounded_rectangle([0, 0, frame.width - 1, frame.height - 1], radius=round(width * 0.13), fill=(18, 12, 48, 255))
    mask = Image.new("L", inner.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, inner.width - 1, inner.height - 1], radius=round(width * 0.1), fill=255)
    frame.paste(inner, (bezel, bezel), mask)
    return frame


def generate_feature_graphic(out_dir: Path, copy: dict) -> None:
    s = SUPERSAMPLE
    width, height = 1024 * s, 500 * s
    canvas = diagonal_gradient(width, height).convert("RGBA")

    # A soft coral glow behind the phone, echoing the icon's "saved" badge.
    glow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([700 * s, 40 * s, 1080 * s, 420 * s], fill=CORAL + (90,))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(70 * s)))

    home = sorted((out_dir / "phoneScreenshots").glob("*_home_saved.png"))
    if home:
        device = phone(home[0], 250 * s)
        shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rounded_rectangle(
            [722 * s, 62 * s, 722 * s + device.width, 62 * s + device.height], radius=34 * s, fill=(10, 4, 40, 140)
        )
        canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18 * s)))
        canvas.alpha_composite(device, (710 * s, 48 * s))

    logo = Image.open(LOGO).convert("RGBA").resize((132 * s, 132 * s), Image.LANCZOS)
    canvas.alpha_composite(logo, (64 * s, 70 * s))

    draw = ImageDraw.Draw(canvas)
    draw.text((64 * s, 226 * s), "Receipt2Sheet", font=font("Arial Bold", 62 * s), fill="white")
    tagline = font("Arial", 28 * s)
    for i, line in enumerate(copy["tagline"]):
        draw.text((66 * s, (312 + i * 38) * s), line, font=tagline, fill=LAVENDER)

    pill_font = font("Arial Bold", 20 * s)
    left, top = 66 * s, 408 * s
    text_w = draw.textlength(copy["pill"], font=pill_font)
    draw.rounded_rectangle([left, top, left + text_w + 36 * s, top + 40 * s], radius=20 * s, fill=CORAL)
    draw.text((left + 18 * s, top + 20 * s), copy["pill"], font=pill_font, fill="white", anchor="lm")

    path = out_dir / "featureGraphic.png"
    canvas.resize((1024, 500), Image.LANCZOS).convert("RGB").save(path)
    print(f"wrote {path}")


if __name__ == "__main__":
    for locale, copy in LOCALES.items():
        images = LISTING / locale / "images"
        images.mkdir(parents=True, exist_ok=True)
        generate_icon(images)
        generate_feature_graphic(images, copy)
