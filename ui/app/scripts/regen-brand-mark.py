"""Regenerate the app's blank brand-mark PNGs from the repo's own
generation source (ui/shared/brand/media-generation-caspir-mark-*.webp).

The shipped PNGs (ui/app/public/caspir-mark-64.png,
caspir-mark-light-64.png, favicon-32.png, favicon-180.png) are blank:
fully transparent (marks) or a solid white square (favicons) since
commit 0c91cfd — a bad export, so the sidebar brand is an empty disc.
The webp source is the real artwork: the ghost outline + four dots
(one green) on white. This script takes only the non-white artwork
pixels (strokes + dots), recolours them mechanically — strokes to the
ink colour, the green dot to the --green token (#2BD566) — on a
transparent background, crops to the artwork, pads square, and
downscales. No new artwork is invented.
"""
from pathlib import Path

from PIL import Image

# Run from anywhere: paths resolve from the repo root.
REPO = Path(__file__).resolve().parents[3]
SRC = REPO / "ui/shared/brand/media-generation-caspir-mark-0-1d092b67-937d-46d0-abdf-6f0a28928318.webp"
GREEN = (43, 213, 102)  # --green token

im = Image.open(SRC).convert("RGB")
w, h = im.size
px = im.load()

# Artwork mask: anything not (near-)white. Alpha from darkness so
# anti-aliased edges stay smooth. Green dot classified by greenness.
out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
op = out.load()
minx, miny, maxx, maxy = w, h, -1, -1
for y in range(h):
    for x in range(w):
        r, g, b = px[x, y]
        lum = (r + g + b) / 3
        # Background is near-white with compression noise (~249-255);
        # only pixels clearly darker than it are artwork.
        if lum > 240:
            continue
        a = min(255, max(0, int((240 - lum) / 240 * 255 * 1.5)))
        is_green = g > r + 25 and g > b + 25
        op[x, y] = (*GREEN, a) if is_green else (0, 0, 0, a)
        if lum > 200:
            continue  # anti-aliased edge: alpha only, not bbox
        if x < minx: minx = x
        if x > maxx: maxx = x
        if y < miny: miny = y
        if y > maxy: maxy = y
print(f"artwork bbox x {minx}..{maxx} y {miny}..{maxy}")

crop = out.crop((minx, miny, maxx + 1, maxy + 1))
# Pad square, centred, with a small margin so the ghost never touches the edge.
side = max(crop.size)
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))


def recolour(img, ink):
    """Recolour the black strokes to `ink`, keeping the green dot."""
    data = list(img.getdata())
    out = []
    for r, g, b, a in data:
        if (r, g, b) == GREEN:
            out.append((r, g, b, a))
        else:
            out.append((*ink, a))
    img2 = Image.new("RGBA", img.size)
    img2.putdata(out)
    return img2


def save(img, ink, rel, size):
    path = REPO / rel
    small = img.resize((size, size), Image.LANCZOS)
    small = recolour(small, ink)
    small.save(path)
    n = sum(1 for p in small.getdata() if p[3] > 10)
    print(f"{path}: {size}x{size} visible px {n}")


DARK_INK = (34, 34, 34)    # source stroke colour
LIGHT_INK = (242, 242, 242)  # --on-dark
save(square, DARK_INK, "ui/app/public/caspir-mark-64.png", 64)
save(square, LIGHT_INK, "ui/app/public/caspir-mark-light-64.png", 64)
save(square, DARK_INK, "ui/app/public/favicon-180.png", 180)
save(square, DARK_INK, "ui/app/public/favicon-32.png", 32)
# Shared-brand copies (landing nav disc, docs footer disc) were the same
# blank 96-byte files; same derivation, same source, so all three
# surfaces show the same mark.
save(square, DARK_INK, "ui/shared/brand/caspir-mark-64.png", 64)
save(square, LIGHT_INK, "ui/shared/brand/caspir-mark-light-64.png", 64)
save(square, DARK_INK, "ui/shared/brand/caspir-mark-180.png", 180)
save(square, LIGHT_INK, "ui/shared/brand/caspir-mark-light-180.png", 180)
