"""Rasterise the CampusLoop marks to PNG/SVG with PIL.

Hand-drawn equivalents of logo.html so the deliverables exist as files:
  - outline circles / arcs via distance fields + supersampling
  - wordmark typeset in Georgia italic (Instrument Serif is not installed
    system-wide; the web version in logo.html uses the real font)
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

OUT = r"D:\Workspace\Project_Management\example_html\logo\export"
os.makedirs(OUT, exist_ok=True)

MOSS = (31, 74, 61)
LOOP = (214, 79, 42)
INK = (22, 32, 28)
PAPER = (244, 239, 230)
CARD = (255, 252, 246)
LOOP_LIGHT = (240, 131, 95)
MOSS_LIGHT = (185, 207, 197)

SS = 4  # supersampling


def rrect(size, radius, fill):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=fill + (255,))
    return img


def ring(draw, cx, cy, r, w, color):
    """Stroke a circle by filling r+w/2 and punching r-w/2.

    cx, cy, r and w are already in supersampled pixel units.
    """
    draw.ellipse([cx - r - w / 2, cy - r - w / 2,
                  cx + r + w / 2, cy + r + w / 2], fill=color)
    draw.ellipse([cx - r + w / 2, cy - r + w / 2,
                  cx + r - w / 2, cy + r - w / 2],
                 fill=(0, 0, 0, 0))


def render_mark(kind, size, fg, bg=None, radius_ratio=0.5):
    S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        if radius_ratio >= 0.5:
            d.ellipse([0, 0, S - 1, S - 1], fill=bg + (255,))
        else:
            d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius_ratio),
                                fill=bg + (255,))
    # design coordinate: 32-unit viewBox mapped onto the tile, glyph at 62 %
    ratio = 0.62
    scale = S * ratio / 32.0
    off = (S - S * ratio) / 2.0
    def T(x, y):
        return (off + x * scale, off + y * scale)

    col = fg + (255,)
    if kind == "loop":
        r = 7.4 * scale
        w = 2.6 * scale
        for cx in (12, 20):
            x, y = T(cx, 16)
            ring(d, x, y, r, w, col)
    elif kind == "hook":
        w = 2.5 * scale
        # arc of radius 8 centred (16,22), from 180° to 0° (upper half)
        cx, cy = T(16, 22)
        r = 8 * scale
        d.arc([cx - r - w / 2, cy - r - w / 2, cx + r + w / 2, cy + r + w / 2],
              start=180, end=360, fill=col, width=int(round(w)))
        # stem
        x0, y0 = T(16, 10)
        x1, y1 = T(16, 27)
        d.line([x0, y0, x1, y1], fill=col, width=int(round(w)))
        for (px, py) in ((x0, y0), (x1, y1)):
            d.ellipse([px - w / 2, py - w / 2, px + w / 2, py + w / 2], fill=col)
        # head — solid disc. A stroked ring here leaves a visible pale dot
        # inside the head at large sizes, which reads as a rendering bug.
        hx, hy = T(16, 6)
        d.ellipse([hx - 3 * scale, hy - 3 * scale,
                   hx + 3 * scale, hy + 3 * scale], fill=col)
    else:  # return — open ring with an arrowhead biting the gap
        w = 2.6 * scale
        cx, cy = T(16, 17)
        r = 9 * scale
        d.arc([cx - r - w / 2, cy - r - w / 2, cx + r + w / 2, cy + r + w / 2],
              start=-30, end=210, fill=col, width=int(round(w)))
        # chevron pointing anticlockwise, tangent to the circle at -30°
        e = math.radians(-30)
        px, py = cx + math.cos(e) * r, cy + math.sin(e) * r
        tx, ty = -math.sin(e), math.cos(e)          # tangent direction
        nx, ny = math.cos(e), math.sin(e)           # outward normal
        k = 5.6 * scale                             # half-height of the head
        tip = (px + tx * 3.4 * scale, py + ty * 3.4 * scale)
        b1 = (px - tx * 2.2 * scale + nx * k, py - ty * 2.2 * scale + ny * k)
        b2 = (px - tx * 2.2 * scale - nx * k, py - ty * 2.2 * scale - ny * k)
        d.polygon([tip, b1, b2], fill=col)

    return img.resize((size, size), Image.LANCZOS)


def wordmark(text_size=40, inverse=False, bg=None, pad=18):
    """Campus + italic Loop, approximating Instrument Serif with Georgia."""
    ui = ImageFont.truetype("georgia.ttf", text_size)
    it = ImageFont.truetype("georgiai.ttf", text_size)
    a, b = "Campus", "Loop"
    wa = ui.getlength(a)
    wb = it.getlength(b)
    asc, desc = ui.getmetrics()
    W = int(wa + wb + pad * 2 + text_size * 0.02)
    H = int(asc + desc + pad)
    img = Image.new("RGBA", (W, H), (bg + (255,)) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    col = PAPER if inverse else INK
    d.text((pad, pad // 2), a, font=ui, fill=col)
    d.text((pad + wa, pad // 2), b, font=it, fill=LOOP_LIGHT if inverse else LOOP)
    return img


def lockup(mark_kind, mark_px, word_px, inverse=False, bg=None, disc=True):
    m = render_mark(mark_kind, mark_px, CARD if inverse else PAPER,
                    MOSS if disc else None, radius_ratio=0.5)
    w_img = wordmark(word_px, inverse=inverse, bg=bg)
    gap = int(mark_px * 0.32) if disc else int(mark_px * 0.22)
    W = m.width + gap + w_img.width
    H = max(m.height, w_img.height)
    canvas = Image.new("RGBA", (W, H), (bg + (255,)) if bg else (0, 0, 0, 0))
    canvas.alpha_composite(m, (0, (H - m.height) // 2))
    canvas.alpha_composite(w_img, (m.width + gap, (H - w_img.height) // 2))
    return canvas


files = []
for kind in ("hook", "loop", "return"):
    for size in (16, 32, 64, 128, 256, 512):
        # disc versions: white glyph on the moss badge
        p = os.path.join(OUT, f"mark-{kind}-{size}.png")
        render_mark(kind, size, PAPER, MOSS).save(p)
        files.append(p)
        # glyph-only version: moss stroke on transparent, for dark backgrounds
        p = os.path.join(OUT, f"mark-{kind}-{size}-plain.png")
        render_mark(kind, size, MOSS if size < 64 else MOSS, None).save(p)
        files.append(p)
    p = os.path.join(OUT, f"mark-{kind}-512-paper.png")
    render_mark(kind, 512, PAPER, None).save(p)
    files.append(p)
    p = os.path.join(OUT, f"appicon-{kind}-512.png")
    render_mark(kind, 512, PAPER, MOSS, radius_ratio=0.24).save(p)
    files.append(p)

    if kind == "loop":
        lk = lockup("loop", 68, 92)
        p = os.path.join(OUT, "lockup-loop-ink.png")
        lk.save(p); files.append(p)
        p = os.path.join(OUT, "lockup-loop-inverse.png")
        lockup("loop", 68, 92, inverse=True, bg=INK).save(p); files.append(p)
        p = os.path.join(OUT, "lockup-loop-moss-nodisc.png")
        lockup("loop", 78, 92, inverse=True, bg=MOSS, disc=False).save(p); files.append(p)
    if kind == "hook":
        p = os.path.join(OUT, "lockup-hook-ink.png")
        lockup("hook", 68, 92).save(p); files.append(p)

# favicon
ico = render_mark("loop", 256, PAPER, MOSS)
ico.save(os.path.join(OUT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
files.append(os.path.join(OUT, "favicon.ico"))

for f in files:
    print(os.path.basename(f), os.path.getsize(f))
print("total files:", len(files))
