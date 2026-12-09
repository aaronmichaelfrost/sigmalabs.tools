"""Builds sigmalabs.tools from the aaronstools.dev site, so the A/B test differs ONLY in the brand.

    python make.py      (from this folder; then commit + push)

Edit the site in C:/Dev/aaronstools-dev (variant A, Aaron Frost): text in i18n/<lang>.json, layout in src/page.html,
`python build.py` there, then run this and push both. What it changes for variant B, on every page and language:
the top bar shows the Sigma Labs logo instead of the name, the tab title, footer, favicon and link-preview image say
Sigma Labs, the pages' own addresses say sigmalabs.tools, and Buy goes to the sigmalabs.tools checkout link (so Polar shows
which site each sale came from). The A/B counts (visitors, views, Buy clicks per site): python C:/Dev/aaronfrost-net/_api/abtest.py
"""
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(os.path.dirname(HERE), "aaronstools-dev")
CHECKOUT_A = "https://buy.polar.sh/polar_cl_3QCJ0bcfAxyvWofvG1XuPGyaEI0o0SRxFnaBB1ROa24"
CHECKOUT_B = "https://buy.polar.sh/polar_cl_pYZRFrND7sh9ihQdL5jMnImenIJ2M4Eci3k9K24hnaM"
LOGO = '<a class="brand logo" href="/"><img src="/img/logo-light.png" width="84" height="32" alt="Sigma Labs"></a>'  # the page is dark
ICONS = '<link rel="icon" href="/img/favicon.png" type="image/png">\n<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">'
OWN_IMG = {"favicon.png", "apple-touch-icon.png", "logo-dark.png", "logo-light.png", "og-tools.png"}  # variant B's own images
SKIP_TOP = {".git", "CNAME", "build.py", "src", "i18n", "__pycache__", ".gitignore", "pricing.json", "_fieldtest.html"}  # A's sources, not part of the site
KEEP_TOP = {".git", "CNAME", "make.py", ".gitignore", "img"}  # B's own files (img is merged below)
CSS_EXTRA = "\n\n.brand.logo { display: inline-flex; align-items: center; }\n.brand.logo img { display: block; height: 32px; width: auto; }\n"


def brand(text, name):
    """Variant A's page text -> variant B's. Every page carries the brand link; an index page also the checkout and footer."""
    out = text.replace("https://aaronstools.dev", "https://sigmalabs.tools")
    out = re.sub(r"(<title>[^<]*?) \| Aaron Frost</title>", r"\1 | Sigma Labs</title>", out)
    out = out.replace('<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">', ICONS)
    a = '<a class="brand" href="https://aaronfrost.net">Aaron Frost</a>'
    if out.count(a) != 1:
        sys.exit(f"{name}: expected the brand link once, found {out.count(a)}: update make.py for the change in variant A")
    out = out.replace(a, LOGO)
    if name.endswith("index.html"):
        for old, new in ((CHECKOUT_A, CHECKOUT_B), ("&copy; 2026 Aaron Frost &middot;", "&copy; 2026 Sigma Labs &middot;")):
            if old not in out:
                sys.exit(f"{name}: '{old[:40]}' is missing: update make.py for the change in variant A")
            out = out.replace(old, new)
    return out


def og_image():
    from PIL import Image, ImageDraw, ImageFont
    W, H, M = 1200, 630, 60
    with open(os.path.join(A, "index.html"), encoding="utf-8") as f:
        page = f.read()
    head = page.split("<h1>", 1)[1].split("</h1>", 1)[0].replace("&amp;", "&")
    head = " ".join(w for w in head.split() if all(ord(ch) < 0x2000 for ch in w))  # Segoe UI has no emoji
    img = Image.new("RGB", (W, H), "#fbfbf9")
    d = ImageDraw.Draw(img)
    bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 46)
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
        y += 60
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
    a_top = set(os.listdir(A))
    # 1) drop what A no longer has (B's own files stay), then copy A's site over, minus its sources
    for name in os.listdir(HERE):
        if name not in KEEP_TOP and (name not in a_top or name in SKIP_TOP):
            path = os.path.join(HERE, name)
            shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    for name in a_top - SKIP_TOP:
        src, dst = os.path.join(A, name), os.path.join(HERE, name)
        if name == "img":
            os.makedirs(dst, exist_ok=True)
            src_imgs = set(os.listdir(src))
            for f in os.listdir(dst):  # images A dropped
                if f not in OWN_IMG and f not in src_imgs:
                    p = os.path.join(dst, f)
                    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
            for f in src_imgs - OWN_IMG - {"favicon.svg"}:
                s, t = os.path.join(src, f), os.path.join(dst, f)
                shutil.copytree(s, t, dirs_exist_ok=True) if os.path.isdir(s) else shutil.copy2(s, t)
        elif os.path.isdir(src):
            if os.path.isdir(dst):
                shutil.rmtree(dst)
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)
    # 2) the brand on every page, in every language
    pages = 0
    for root, dirs, files in os.walk(HERE):
        dirs[:] = [d for d in dirs if d not in (".git", "img")]
        for f in files:
            if f.endswith(".html"):
                p = os.path.join(root, f)
                with open(p, encoding="utf-8") as fh:
                    text = fh.read()
                with open(p, "w", encoding="utf-8", newline="\n") as fh:
                    fh.write(brand(text, os.path.relpath(p, HERE).replace("\\", "/")))
                pages += 1
    with open(os.path.join(HERE, "style.css"), "a", encoding="utf-8", newline="") as f:
        f.write(CSS_EXTRA)
    og_image()
    with open(os.path.join(HERE, "CNAME"), "w") as f:
        f.write("sigmalabs.tools\n")
    print(f"built sigmalabs.tools from {A}: {pages} pages")
    subprocess.run(["git", "-C", HERE, "status", "--short"])


if __name__ == "__main__":
    main()
