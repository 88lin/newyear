# -*- coding: utf-8 -*-
"""Pre-render static JPG previews for surname marks, greeting cards and OG cover."""
import sys
import os
import json
import math
import subprocess
import shutil

sys.stdout.reconfigure(encoding="utf-8")

from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = sys.argv[1] if len(sys.argv) > 1 else r"E:\AIx01\spring-tools"
OUT_DIR = os.path.join(ROOT, "assets", "previews")
if os.path.isdir(os.path.join(OUT_DIR, "marks")):
    shutil.rmtree(os.path.join(OUT_DIR, "marks"))
os.makedirs(os.path.join(OUT_DIR, "marks"), exist_ok=True)
os.makedirs(os.path.join(OUT_DIR, "samples"), exist_ok=True)

W_FONT_DIR = r"C:\Windows\Fonts"
SERIF_PATH = os.path.join(W_FONT_DIR, "STZHONGS.TTF")
KAI_PATH = os.path.join(W_FONT_DIR, "simkai.ttf")
SANS_PATH = os.path.join(W_FONT_DIR, "msyh.ttc")
SMILEY_PATH = os.path.join(ROOT, "assets", "fonts", "SmileySans.woff2")
SUB600_PATH = os.path.join(W_FONT_DIR, "msyhbd.ttc")

CINNABAR = (180, 50, 39)
CINNABAR_DEEP = (140, 31, 23)
GOLD = (173, 135, 65)
GOLD_LIGHT = (239, 211, 161)
PAPER = (245, 239, 227)
PAPER_LIGHT = (250, 246, 238)
INK = (33, 28, 24)
MUTED = (125, 114, 104)
IVORY = (251, 240, 218)

_font_cache = {}


def font(path, size):
    key = (path, int(size))
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(path, int(size))
    return _font_cache[key]


def tracked_size(draw, text, fnt, tracking):
    chars = list(text)
    if not chars:
        return 0
    widths = [draw.textlength(ch, font=fnt) for ch in chars]
    return sum(widths) + tracking * (len(chars) - 1)


def draw_tracked(draw, cx, y, text, fnt, fill, tracking, anchor="mm"):
    total = tracked_size(draw, text, fnt, tracking)
    if anchor == "lm":
        x = cx
    else:
        x = cx - total / 2
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill, anchor="lm")
        x += draw.textlength(ch, font=fnt) + tracking


def diamond(draw, cx, cy, r, fill):
    draw.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill=fill)


_paper_bg_cache = {}


def paper_bg(size):
    key = int(size)
    if key in _paper_bg_cache:
        return _paper_bg_cache[key].copy()
    base = Image.new("RGB", (size, size), PAPER)
    # soft radial warm center via resized small gradient
    small = 96
    grad = Image.new("L", (small, small))
    gp = grad.load()
    for yy in range(small):
        for xx in range(small):
            d = math.hypot((xx - small / 2) / (small / 2), (yy - small * 0.44) / (small / 2))
            v = max(0.0, min(1.0, d / 1.35))
            gp[xx, yy] = int(255 * (1 - v))
    grad = grad.resize((size, size), Image.BICUBIC)
    warm = Image.new("RGB", (size, size), (255, 252, 245))
    edge = Image.new("RGB", (size, size), (232, 222, 204))
    base = Image.composite(warm, edge, grad)
    noise = Image.effect_noise((size, size), 28).convert("RGB")
    base = Image.blend(base, noise, 0.055)
    _paper_bg_cache[key] = base
    return base.copy()


def red_bg(size):
    small = 96
    grad = Image.new("L", (small, small))
    gp = grad.load()
    for yy in range(small):
        for xx in range(small):
            d = math.hypot((xx - small * 0.5) / (small * 0.62), (yy - small * 0.46) / (small * 0.62))
            v = max(0.0, min(1.0, d))
            gp[xx, yy] = int(255 * (1 - v))
    grad = grad.resize((size, size), Image.BICUBIC)
    base = Image.new("RGB", (size, size), (176, 45, 34))
    center = Image.new("RGB", (size, size), (198, 60, 46))
    base = Image.composite(center, base, grad)
    # radial composite with edge darker
    edge_img = Image.new("RGB", (size, size), (140, 31, 23))
    base = Image.composite(base, edge_img, grad)
    noise = Image.effect_noise((size, size), 26).convert("RGB")
    base = Image.blend(base, noise, 0.05)
    return base


def grain_on_seal(img, box):
    x0, y0, w = box
    n = int(w * w / 480)
    noise = Image.effect_noise((w, w), 60)
    # random sparse specks using threshold on noise
    specks = noise.point(lambda p: 255 if p > 224 else 0)
    speck_layer = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    mask = specks
    color_layer = Image.new("RGBA", (w, w), (245, 239, 227, 48))
    speck_layer.paste(color_layer, (0, 0), mask)
    img.alpha_composite(speck_layer, (int(x0), int(y0)))


def draw_seal(img, x, y, size, chars, mode="white", trad=False):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r = int(size * 0.045)
    x, y, size = int(x), int(y), int(size)
    if mode == "red":
        d.rounded_rectangle([x, y, x + size, y + size], radius=r, fill=PAPER_LIGHT, outline=CINNABAR, width=max(2, int(size * 0.03)))
        pad = int(size * 0.055)
        d.rounded_rectangle([x + pad, y + pad, x + size - pad, y + size - pad], radius=max(2, r // 2), outline=CINNABAR, width=max(1, int(size * 0.007)))
        fg = CINNABAR
    else:
        d.rounded_rectangle([x, y, x + size, y + size], radius=r, fill=CINNABAR)
        pad = int(size * 0.048)
        d.rounded_rectangle([x + pad, y + pad, x + size - pad, y + size - pad], radius=max(2, int(r * 0.7)), outline=(245, 239, 227), width=max(1, int(size * 0.011)))
        fg = PAPER_LIGHT

    chars = list(chars.strip())
    sw = max(1, int(size * 0.0025))
    if len(chars) == 1:
        f = font(SERIF_PATH, size * 0.64)
        d.text((x + size / 2, y + size * 0.52), chars[0], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
    elif len(chars) == 2:
        f = font(SERIF_PATH, size * 0.42)
        xs = (x + size * 0.72, x + size * 0.28) if trad else (x + size * 0.28, x + size * 0.72)
        d.text((xs[0], y + size * 0.51), chars[0], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
        d.text((xs[1], y + size * 0.51), chars[1], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
    elif len(chars) == 3:
        f = font(SERIF_PATH, size * 0.31)
        d.text((x + size * 0.5, y + size * 0.28), chars[0], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
        d.text((x + size * 0.30, y + size * 0.73), chars[1], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
        d.text((x + size * 0.70, y + size * 0.73), chars[2], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)
    else:
        f = font(SERIF_PATH, size * 0.31)
        pos = [(0.75, 0.26), (0.75, 0.75), (0.25, 0.26), (0.25, 0.75)] if trad else [(0.25, 0.26), (0.75, 0.26), (0.25, 0.75), (0.75, 0.75)]
        for i in range(4):
            px = x + size * pos[i][0]
            py = y + size * pos[i][1]
            d.text((px, py), chars[i], font=f, fill=fg, anchor="mm", stroke_width=sw, stroke_fill=fg)

    import random
    rng = random.Random(int(size) * 7 + int(x))
    ld = ImageDraw.Draw(layer)
    cnt = int(size * size / 1050)
    dot_col = (245, 239, 227, 95) if mode != "red" else (180, 50, 39, 45)
    for _ in range(cnt):
        px = x + rng.randint(int(size * 0.06), int(size * 0.93))
        py = y + rng.randint(int(size * 0.06), int(size * 0.93))
        rr = 1 if rng.random() < 0.8 else 2
        ld.rectangle([px, py, px + rr - 1, py + rr - 1], fill=dot_col)
    img_rgba = img.convert("RGBA")
    img_rgba.alpha_composite(layer)
    return img_rgba.convert("RGB")


def draw_frame(d, w, h, color, inset1=56, inset2=68):
    d.rectangle([inset1, inset1, w - inset1, h - inset1], outline=color, width=2)
    d.rectangle([inset2, inset2, w - inset2, h - inset2], outline=color, width=1)


def render_mark(word, surname, tpl="round", size=720, seal_mode="white", sub=""):
    word = "".join(word.split()) or "三羊开泰"
    surname = (surname or word[0])[0]
    s = size / 1024.0

    if tpl == "round":
        img = red_bg(size)
        d = ImageDraw.Draw(img)
        def P(v):
            return v * s
        d.ellipse([P(512 - 440), P(512 - 440), P(512 + 440), P(512 + 440)], outline=GOLD_LIGHT, width=max(2, int(3 * s)))
        d.ellipse([P(512 - 426), P(512 - 426), P(512 + 426), P(512 + 426)], outline=GOLD_LIGHT, width=1)
        for i in range(24):
            a = (i / 24.0) * math.pi * 2
            px = P(512 + math.cos(a) * 412)
            py = P(512 + math.sin(a) * 412)
            diamond(d, px, py, P(4.5 if i % 3 == 0 else 2.5), GOLD_LIGHT)
        d.ellipse([P(512 - 336), P(512 - 336), P(512 + 336), P(512 + 336)], outline=(206, 164, 108), width=1)

        draw_tracked(d, P(512), P(138), sub or "丁未 · 羊年纳福", font(SERIF_PATH, P(27)), GOLD_LIGHT, P(6))

        chars = list(word)
        sw = max(1, int(2 * s))
        if len(chars) == 4:
            f = font(SERIF_PATH, P(196))
            pos = [(372, 362), (652, 362), (372, 662), (652, 662)]
            for i in range(4):
                d.text((P(pos[i][0]), P(pos[i][1] + 10)), chars[i], font=f, fill=IVORY, anchor="mm", stroke_width=sw, stroke_fill=IVORY)
        elif len(chars) <= 2:
            f = font(SERIF_PATH, P(220))
            d.text((P(512), P(512)), word, font=f, fill=IVORY, anchor="mm", stroke_width=sw, stroke_fill=IVORY)
        else:
            f = font(SERIF_PATH, P(172))
            half = (len(chars) + 1) // 2
            d.text((P(512), P(424)), "".join(chars[:half]), font=f, fill=IVORY, anchor="mm", stroke_width=sw, stroke_fill=IVORY)
            d.text((P(512), P(628)), "".join(chars[half:]), font=f, fill=IVORY, anchor="mm", stroke_width=sw, stroke_fill=IVORY)

        draw_tracked(d, P(512), P(886), surname + "氏 · 二〇二七", font(SERIF_PATH, P(27)), GOLD_LIGHT, P(6))
        return img

    if tpl == "seal":
        img = paper_bg(size)
        d = ImageDraw.Draw(img)
        draw_frame(d, size, size, (204, 180, 132))
        img = draw_seal(img, 192 * s, 144 * s, 640 * s, word, seal_mode)
        d = ImageDraw.Draw(img)
        draw_tracked(d, 512 * s, 866 * s, sub or surname + "氏 · 丁未新春", font(SERIF_PATH, 36 * s), INK, 8 * s)
        draw_tracked(d, 512 * s, 912 * s, "2027 YEAR OF THE GOAT", font(SANS_PATH, 20 * s), MUTED, 2.5 * s)
        return img

    if tpl == "initial":
        img = paper_bg(size)
        d = ImageDraw.Draw(img)
        draw_frame(d, size, size, (204, 180, 132))
        img = draw_seal(img, 146 * s, 328 * s, 368 * s, surname, seal_mode)
        d = ImageDraw.Draw(img)
        col = list(word[1:]) if word[0] == surname else list(word)
        if not col:
            col = ["吉"]
        sw = max(1, int(1.8 * s))
        if len(col) <= 3:
            fsize = 220 if len(col) == 1 else (196 if len(col) == 2 else 168)
            f = font(SERIF_PATH, fsize * s)
            step = fsize * 1.26 * s
            start_y = 512 * s - ((len(col) - 1) * step) / 2
            for k, ch in enumerate(col):
                d.text((672 * s, start_y + k * step), ch, font=f, fill=INK, anchor="mm", stroke_width=sw, stroke_fill=INK)
        else:
            f = font(SERIF_PATH, 166 * s)
            coords = [(732, 424), (732, 612), (556, 424), (556, 612)]
            for k in range(4):
                d.text((coords[k][0] * s, coords[k][1] * s), col[k], font=f, fill=INK, anchor="mm", stroke_width=sw, stroke_fill=INK)
        draw_tracked(d, 672 * s, 186 * s, "丁未", font(SERIF_PATH, 30 * s), GOLD, 6 * s)
        draw_tracked(d, 512 * s, 892 * s, sub or surname + "氏专属 · 万事顺遂", font(SERIF_PATH, 34 * s), INK, 6 * s)
        return img

    # classic
    img = paper_bg(size)
    d = ImageDraw.Draw(img)
    draw_frame(d, size, size, CINNABAR, int(58 * s), int(70 * s))
    draw_tracked(d, 512 * s, 218 * s, sub or "丁未新春 · 诸事顺遂", font(SERIF_PATH, 28 * s), GOLD, 8 * s)
    n = len(word)
    fs2 = 224 if n <= 3 else (186 if n == 4 else 140)
    f = font(SERIF_PATH, fs2 * s)
    draw_tracked(d, 512 * s, 496 * s, word, f, INK, (8 if n >= 5 else 20) * s)
    d.rectangle([312 * s, 668 * s, 480 * s, 672 * s], fill=CINNABAR)
    d.rectangle([544 * s, 668 * s, 712 * s, 672 * s], fill=CINNABAR)
    diamond(d, 512 * s, 670 * s, 9 * s, CINNABAR)
    draw_tracked(d, 512 * s, 806 * s, surname + "氏雅藏 · 二〇二七", font(SERIF_PATH, 34 * s), MUTED, 6 * s)
    img = draw_seal(img, 806 * s, 802 * s, 76 * s, "吉", "white")
    return img


NO_LINE_START = set("，。、；：？！）」』】》”’…—～·％%")


def wrap_text_pil(draw, text, fnt, max_w):
    lines = []
    for para in text.split("\n"):
        para = para.strip()
        if not para:
            continue
        cur = ""
        for ch in para:
            test = cur + ch
            if cur and draw.textlength(test, font=fnt) > max_w:
                if ch in NO_LINE_START:
                    lines.append(test)
                    cur = ""
                else:
                    lines.append(cur)
                    cur = ch
            else:
                cur = test
        if cur:
            if lines and len(cur) <= 1:
                lines[-1] += cur
            else:
                lines.append(cur)
    return lines


def render_card(text, me="", theme="paper", w=1080, h=1440):
    is_red = theme == "red"
    sx, sy = w / 1080.0, h / 1440.0
    if is_red:
        base = Image.new("RGB", (w, h), (140, 31, 23))
        g = Image.new("L", (64, 64))
        gp = g.load()
        for yy in range(64):
            for xx in range(64):
                dd = math.hypot((xx - 32) / 40, (yy - 24) / 40)
                gp[xx, yy] = int(255 * max(0, min(1, 1 - dd)))
        g = g.resize((w, h), Image.BICUBIC)
        img = Image.composite(Image.new("RGB", (w, h), (195, 58, 44)), base, g)
        noise = Image.effect_noise((w, h), 26).convert("RGB")
        img = Image.blend(img, noise, 0.05)
    else:
        base = Image.new("RGB", (w, h), PAPER)
        noise = Image.effect_noise((w, h), 26).convert("RGB")
        img = Image.blend(base, noise, 0.05)

    d = ImageDraw.Draw(img)
    frame_c = (228, 199, 143) if is_red else (196, 92, 82)
    d.rectangle([44 * sx, 44 * sy, w - 44 * sx, h - 44 * sy], outline=frame_c, width=max(1, int(2.4 * sx)))
    d.rectangle([60 * sx, 60 * sy, w - 60 * sx, h - 60 * sy], outline=frame_c, width=1)

    img = draw_seal(img, w / 2 - 48 * sx, 124 * sy, 96 * sx, me[0] if me else "福", "red" if is_red else "white")
    d = ImageDraw.Draw(img)
    fg = GOLD_LIGHT if is_red else CINNABAR
    draw_tracked(d, w / 2, 272 * sy, "丁未羊年 · 新春敬贺", font(SERIF_PATH, 28 * sx), fg, 8 * sx)
    d.line([(w / 2 - 110 * sx, 322 * sy), (w / 2 + 110 * sx, 322 * sy)], fill=fg, width=max(1, int(1.5 * sx)))
    diamond(d, w / 2, 322 * sy, 6 * sx, fg)

    area_top = 368 * sy
    area_bottom = (1140 if me else 1210) * sy
    avail_h = area_bottom - area_top
    fs = 62 * sx
    while fs >= 34 * sx:
        f = font(SERIF_PATH, fs)
        lines = wrap_text_pil(d, text, f, w - 260 * sx)
        lh = fs * 1.72
        total_h = len(lines) * lh - (lh - fs)
        if total_h <= avail_h:
            break
        fs -= 1.5 * sx
    f = font(SERIF_PATH, fs)
    lh = fs * 1.72
    lines = wrap_text_pil(d, text, f, w - 260 * sx)

    widest = max(d.textlength(l, font=f) for l in lines) if lines else 0
    start_x = (w - widest) / 2
    block_h = len(lines) * lh - (lh - fs)
    start_y = area_top + max(0, (avail_h - block_h) / 2) + fs * 0.82
    body_c = IVORY if is_red else INK
    for i, ln in enumerate(lines):
        d.text((start_x, start_y + i * lh), ln, font=f, fill=body_c, anchor="lm")

    if me:
        sig = me + " 敬贺"
        fsig = font(SERIF_PATH, 38 * sx)
        sig_w = tracked_size(d, sig, fsig, 4 * sx)
        sxp = w - 148 * sx - sig_w - 60 * sx
        draw_tracked(d, sxp, 1222 * sy, sig, fsig, GOLD_LIGHT if is_red else INK, 4 * sx, anchor="lm")
        img = draw_seal(img, w - 152 * sx, 1180 * sy, 62 * sx, me[0], "red" if is_red else "white")
        d = ImageDraw.Draw(img)

    draw_tracked(d, w / 2, 1332 * sy, "二〇二七 · 丁未羊年", font(SANS_PATH, 23 * sx), (228, 199, 143) if is_red else MUTED, 2 * sx)
    draw_tracked(d, w / 2, 1368 * sy, "新年体面局 · 纯模板排版无 AI 水印", font(SANS_PATH, 19 * sx), (205, 170, 118) if is_red else (160, 150, 138), 1 * sx)
    return img


def render_glaze_sample(word, ink_rgb, fill_rgb, line_rgb, size=720):
    s = size / 1024.0
    grad = Image.new("L", (128, 128))
    gp = grad.load()
    for yy in range(128):
        for xx in range(128):
            t = (xx * 0.423 + yy * 0.906) / (128 * 1.33)
            t = max(0.0, min(1.0, (t - 0.12) / 0.88))
            gp[xx, yy] = int(t * 255)
    grad = grad.resize((size, size), Image.BICUBIC)
    img = Image.composite(Image.new("RGB", (size, size), fill_rgb), Image.new("RGB", (size, size), (255, 255, 255)), grad)
    d = ImageDraw.Draw(img)

    # ghost "27"
    ghost_c = (214, 231, 255) if ink_rgb == (29, 78, 216) else (250, 213, 229)
    d.text((940 * s, 940 * s), "27", font=font(SMILEY_PATH, 280 * s), fill=ghost_c, anchor="rs")

    d.rounded_rectangle([44 * s, 44 * s, 980 * s, 980 * s], radius=64 * s, outline=line_rgb, width=max(2, int(3 * s)))

    label = "2027 丁未羊年"
    f_lab = font(SUB600_PATH, 30 * s)
    tw = tracked_size(d, label, f_lab, 0)
    pw = tw + 82 * s
    px = (size - pw) / 2
    py = 108 * s
    ph = 64 * s
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=ph / 2, fill=(255, 255, 255), outline=line_rgb, width=max(1, int(2 * s)))
    dot_c = (96, 165, 250) if ink_rgb == (29, 78, 216) else (240, 122, 166)
    r = 7 * s
    cx_dot = px + 32 * s
    d.ellipse([cx_dot - r, py + ph / 2 - r, cx_dot + r, py + ph / 2 + r], fill=dot_c)
    draw_tracked(d, px + 52 * s, py + ph / 2 + 1 * s, label, f_lab, ink_rgb, 0, anchor="lm")

    f = font(SMILEY_PATH, 224 * s)
    pos = [(330, 366 + 12), (694, 366 + 12), (330, 658 + 12), (694, 658 + 12)]
    chars = list(word)
    for i in range(4):
        d.text((pos[i][0] * s, pos[i][1] * s), chars[i], font=f, fill=ink_rgb, anchor="mm")

    bottom_txt = "平安喜乐 · 万事顺遂"
    fb = font(SUB600_PATH, 32 * s)
    bw = tracked_size(d, bottom_txt, fb, 4 * s)
    d.rounded_rectangle([512 * s - bw / 2 - 12 * s, (820 - 21) * s, 512 * s + bw / 2 + 12 * s, (820 + 1) * s], radius=6 * s, fill=(250, 220, 122))
    draw_tracked(d, 512 * s, 830 * s, bottom_txt, fb, (68, 78, 107), 4 * s)
    draw_tracked(d, 512 * s, 898 * s, "丁未 · 羊年纳福", font(SMILEY_PATH, 34 * s), ink_rgb, 3 * s)
    return img


def render_og():
    W, H = 1200, 630
    base = Image.new("RGB", (W, H), (250, 251, 255))
    # soft radial glows
    def glow_layer(cx, cy, radius, color):
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        small = 64
        m = Image.new("L", (small, small))
        mp = m.load()
        for yy in range(small):
            for xx in range(small):
                dd = math.hypot(xx - small / 2, yy - small / 2) / (small / 2)
                mp[xx, yy] = int(255 * max(0.0, 1 - dd) ** 1.5)
        m = m.resize((int(radius * 2), int(radius * 2)), Image.BICUBIC)
        patch = Image.new("RGBA", m.size, color + (110,))
        patch.putalpha(m.point(lambda v: int(v * 0.45)))
        layer.paste(patch, (int(cx - radius), int(cy - radius)), patch)
        return layer
    rgba = base.convert("RGBA")
    for (cx, cy, rr, col) in [(980, 60, 460, (147, 197, 253)), (180, 90, 380, (251, 207, 232)), (560, 320, 320, (167, 243, 208))]:
        g = glow_layer(cx, cy, rr, col)
        rgba.alpha_composite(g)
    img = rgba.convert("RGB")
    d = ImageDraw.Draw(img)

    # right pastel glaze card preview
    mark = render_mark("杨眉吐气", "杨", "round", size=640).resize((430, 430), Image.LANCZOS)
    mask = Image.new("L", (430, 430), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 429, 429], radius=38, fill=255)
    # shadow
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([702, 112, 1132, 542], radius=38, fill=(37, 99, 235, 32))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    img = Image.alpha_composite(img.convert("RGBA"), sh).convert("RGB")
    img.paste(mark, (688, 88), mask)
    d = ImageDraw.Draw(img)

    # eyebrow
    d.text((86, 106), "2027 · 丁未羊年 · SPRING FESTIVAL TOOLKIT", font=font(r"C:\Windows\Fonts\msyh.ttc", 20), fill=(29, 78, 216), anchor="lm")

    ftitle = font(r"C:\Windows\Fonts\msyhbd.ttc", 88)
    d.text((82, 206), "拜年得体面，", font=ftitle, fill=(22, 28, 51), anchor="lm")
    # line 2 with yellow highlight behind 心意
    x2 = 82
    pre = "出手有"
    d.text((x2, 312), pre, font=ftitle, fill=(22, 28, 51), anchor="lm")
    x_pre = d.textlength(pre, font=ftitle)
    w_heart = d.textlength("心意", font=ftitle)
    d.rounded_rectangle([x2 + x_pre - 8, 320, x2 + x_pre + w_heart + 8, 356], radius=10, fill=(246, 202, 69))
    d.text((x2 + x_pre, 312), "心意", font=ftitle, fill=(22, 28, 51), anchor="lm")
    d.text((x2 + x_pre + w_heart, 312), "。", font=ftitle, fill=(22, 28, 51), anchor="lm")

    d.text((86, 416), "分寸话术定制 · 姓氏谐音字标 · 红包封面日历", font=font(r"C:\Windows\Fonts\msyh.ttc", 26), fill=(68, 78, 107), anchor="lm")
    # blue pill CTA
    d.rounded_rectangle([86, 478, 332, 538], radius=30, fill=(37, 99, 235))
    d.text((209, 508), "免费使用 · 无 AI 水印", font=font(r"C:\Windows\Fonts\msyh.ttc", 23), fill=(255, 255, 255), anchor="mm")
    img.save(os.path.join(OUT_DIR, "og-cover.jpg"), "JPEG", quality=90)


def load_data():
    data_file = os.path.join(ROOT, "src", "data", "wishes-data.js")
    surnames = {}
    if os.path.exists(data_file):
        js = "global.window={};require(" + json.dumps(data_file.replace("\\", "/")) + ");process.stdout.write(JSON.stringify(window.WISHES_DATA||{}));"
        out = subprocess.check_output(["node", "-e", js], cwd=ROOT)
        obj = json.loads(out.decode("utf-8"))
        surnames = obj.get("surnames") or {}

    if not surnames:
        surnames = {
            "杨": ["杨眉吐气", "喜气杨杨", "杨帆起航"],
            "钱": ["钱程似锦"],
            "刘": ["刘住好运"],
            "陈": ["陈心如意"],
            "王": ["万事胜意"],
            "张": ["张弛有度"]
        }
    # ensure flagship surnames always have previews
    for k, v in [("杨", ["杨眉吐气"]), ("王", ["三阳开泰"]), ("李", ["大吉大李"]), ("张", ["张弛有度"]), ("钱", ["钱程似锦"])]:
        if k not in surnames:
            surnames[k] = v
    return surnames


def main():
    slugs = json.load(open(os.path.join(ROOT, "scripts", "surnames-slugs.json"), encoding="utf-8"))
    surnames = load_data()
    used_slugs = set()
    manifest = {}
    for s, words in surnames.items():
        if not s:
            continue
        base_slug = slugs.get(s, "s" + str(ord(s)))
        slug = base_slug
        i = 2
        while slug in used_slugs:
            slug = f"{base_slug}-{i}"
            i += 1
        used_slugs.add(slug)
        words = [w for w in (words or []) if w and w.strip()] or ["平安喜乐"]
        word = words[0]
        img = render_mark(word, s, "round", size=720)
        img.save(os.path.join(OUT_DIR, "marks", f"{slug}.jpg"), "JPEG", quality=87)
        manifest[s] = {"slug": slug, "word": word}

    # Sample 6 templates for Yang
    for tpl in ["round", "seal", "initial", "classic"]:
        render_mark("杨眉吐气", "杨", tpl, size=720).save(os.path.join(OUT_DIR, "samples", f"yang-{tpl}.jpg"), "JPEG", quality=88)
    render_glaze_sample("杨眉吐气", (29, 78, 216), (234, 242, 255), (207, 225, 255)).save(os.path.join(OUT_DIR, "samples", "yang-glaze-blue.jpg"), "JPEG", quality=88)
    render_glaze_sample("杨眉吐气", (190, 43, 98), (255, 234, 242), (251, 207, 224)).save(os.path.join(OUT_DIR, "samples", "yang-glaze-rose.jpg"), "JPEG", quality=88)

    card_text = "谢谢你这一年的指点，让我少走了很多弯路。新春愿你少些操劳，多些从容，家人安康，万事顺遂。"
    render_card(card_text, me="林晓", theme="paper", w=750, h=1000).save(os.path.join(OUT_DIR, "samples", "card-paper.jpg"), "JPEG", quality=88)
    render_card("愿你新的一年，手上有活干，卡里有余额，心里有底气，身边有热乎饭。", me="", theme="red", w=750, h=1000).save(os.path.join(OUT_DIR, "samples", "card-red.jpg"), "JPEG", quality=88)

    render_og()

    print(f"previews generated for {len(manifest)} surnames + 4 templates + 2 cards + og-cover")


if __name__ == "__main__":
    main()
