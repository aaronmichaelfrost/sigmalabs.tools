"""Builds sigmalabs.tools from the aaronstools.dev page, so the A/B test differs ONLY in the brand.

    python make.py      (from this folder; then commit + push)

Edit the page in C:/Dev/aaronstools-dev (variant A, Aaron Frost), run this, push both. What it changes for variant B:
the top bar shows the Sigma Labs logo instead of the name, the tab title, footer, favicon and link-preview image say
Sigma Labs, the page's own URLs say sigmalabs.tools, and Buy goes to the sigmalabs.tools checkout link (so Polar shows which
site each sale came from). The A/B counts (visitors, views, Buy clicks per site): python C:/Dev/aaronfrost-net/_api/abtest.py
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(os.path.dirname(HERE), "aaronstools-dev")
CHECKOUT_A = "https://buy.polar.sh/polar_cl_3QCJ0bcfAxyvWofvG1XuPGyaEI0o0SRxFnaBB1ROa24"
CHECKOUT_B = "https://buy.polar.sh/polar_cl_pYZRFrND7sh9ihQdL5jMnImenIJ2M4Eci3k9K24hnaM"
LOGO = '<a class="brand logo" href="/"><img src="img/logo-light.png" width="84" height="32" alt="Sigma Labs"></a>'  # the page is dark
ICONS = '<link rel="icon" href="/img/favicon.png" type="image/png">\n<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">'
OWN = {"favicon.png", "apple-touch-icon.png", "logo-dark.png", "logo-light.png", "og-tools.png"}  # variant B's own images

PAGE = [  # (old, new, how many times it must appear in variant A)
    ("<title>Game dev tools | Aaron Frost</title>", "<title>Game dev tools | Sigma Labs</title>", 1),
    ('href="https://aaronstools.dev/"', 'href="https://sigmalabs.tools/"', 1),
    ('content="https://aaronstools.dev/"', 'content="https://sigmalabs.tools/"', 1),
    ('content="https://aaronstools.dev/img/og-tools.png"', 'content="https://sigmalabs.tools/img/og-tools.png"', 1),
    ('<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">', ICONS, 1),
    ('<a class="brand" href="https://aaronfrost.net">Aaron Frost</a>', LOGO, 1),
    ("&copy; 2026 Aaron Frost &middot;", "&copy; 2026 Sigma Labs &middot;", 1),
    (CHECKOUT_A, CHECKOUT_B, 3),
]
NOT_FOUND = [
    ("<title>Not found | Aaron Frost</title>", "<title>Not found | Sigma Labs</title>", 1),
    ('<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">', ICONS, 1),
    ('<a class="brand" href="https://aaronfrost.net">Aaron Frost</a>', LOGO, 1),
]
CSS_EXTRA = "\n\n.brand.logo { display: inline-flex; align-items: center; }\n.brand.logo img { display: block; height: 32px; width: auto; }\n"


def swap(name, reps):
    with open(os.path.join(A, name), encoding="utf-8", newline="") as f:
        s = f.read()
    for old, new, n in reps:
        if s.count(old) != n:
            sys.exit(f"{name}: expected {n} x {old[:70]!r}, found {s.count(old)}: update make.py for the change in variant A")
        s = s.replace(old, new)
    with open(os.path.join(HERE, name), "w", encoding="utf-8", newline="") as f:
        f.write(s)


def og_image():
    from PIL import Image, ImageDraw, ImageFont
    W, H, M = 1200, 630, 60
    with open(os.path.join(A, "index.html"), encoding="utf-8") as f:
        page = f.read()
    head = page.split("<h1>", 1)[1].split("</h1>", 1)[0].replace("&amp;", "&")
    head = " ".join(w for w in head.split() if all(ord(ch) < 0x2000 for ch in w))
    img = Image.new("RGB", (W, H), "#fbfbf9")
    d = ImageDraw.Draw(img)
    bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 42)
    reg = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 24)
    lines, cur = [], ""
    for w in head.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=bold) > W - 2 * M:
            lines.append(cur)
            cur = w
        else:
            cur = t
    lines.append(cur)
    y = 46
    for line in lines:
        d.text((M, y), line, font=bold, fill="#16171a")
        y += 56
    chart = Image.open(os.path.join(A, "img", "steam-releases-month.png")).convert("RGB")
    cw = W - 2 * M
    chart = chart.resize((cw, round(chart.height * cw / chart.width)), Image.LANCZOS)
    top = y + 20
    img.paste(chart.crop((0, 0, cw, min(chart.height, 562 - top))), (M, top))
    logo = Image.open(os.path.join(HERE, "img", "logo-dark.png")).convert("RGBA")
    logo = logo.resize((round(logo.width * 40 / logo.height), 40), Image.LANCZOS)
    img.paste(logo, (M, 576), logo)
    t = "Chart: SteamDB"
    d.text((W - M - d.textlength(t, font=reg), 584), t, font=reg, fill="#8a8e95")
    img.save(os.path.join(HERE, "img", "og-tools.png"), optimize=True)


def main():
    swap("index.html", PAGE)
    swap("404.html", NOT_FOUND)
    with open(os.path.join(A, "style.css"), encoding="utf-8", newline="") as f:
        css = f.read()
    with open(os.path.join(HERE, "style.css"), "w", encoding="utf-8", newline="") as f:
        f.write(css.rstrip() + CSS_EXTRA)
    os.makedirs(os.path.join(HERE, "img"), exist_ok=True)
    wanted = set()
    for name in os.listdir(os.path.join(A, "img")):
        if name in OWN or name == "favicon.svg":
            continue
        wanted.add(name)
        src, dst = os.path.join(A, "img", name), os.path.join(HERE, "img", name)
        if os.path.isdir(src):  # e.g. img/pay (the payment logos)
            shutil.copytree(src, dst, dirs_exist_ok=True)
        else:
            shutil.copy2(src, dst)
    for name in os.listdir(os.path.join(HERE, "img")):  # images variant A dropped
        if name not in wanted and name not in OWN:
            path = os.path.join(HERE, "img", name)
            shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    og_image()
    with open(os.path.join(HERE, "CNAME"), "w") as f:
        f.write("sigmalabs.tools\n")
    print("built sigmalabs.tools from", A)
    subprocess.run(["git", "-C", HERE, "status", "--short"])


if __name__ == "__main__":
    main()
