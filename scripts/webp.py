#!/usr/bin/env python3
"""Crée une version WebP (plus légère) à côté de chaque photo JPEG de src/assets,
et une version portrait du héros pour les téléphones (-m.webp).
Usage : python3 scripts/webp.py   (ne recrée que les fichiers manquants ou plus anciens)
"""
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'src' / 'assets'
DIRS = ['photos', 'hero', 'villes', 'realisations', 'img']
SKIP = {'og.jpg'}
# Héros de l'accueil : recadrage portrait pour mobile (position horizontale du sujet, de 0 à 1)
HERO_FOCUS = {'voute': .45, 'piscine': .56, 'mas': .42, 'escaliers': .40}


def fresh(src: Path, dst: Path) -> bool:
    return dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime


n = 0
# Photos envoyées depuis Pages CMS (téléphone) : réduites à 1600 px si elles sont plus grandes
for f in sorted((ROOT / 'realisations').glob('*')):
    if f.suffix.lower() not in ('.jpg', '.jpeg', '.png'):
        continue
    im = ImageOps.exif_transpose(Image.open(f))
    if max(im.size) > 2000:
        im.thumbnail((1600, 1600), Image.LANCZOS)
        im.convert('RGB').save(f, quality=85, optimize=True) if f.suffix.lower() != '.png' else im.save(f, optimize=True)
        n += 1

for d in DIRS:
    for jpg in sorted(p for p in (ROOT / d).glob('*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png')):
        if jpg.name in SKIP:
            continue
        out = jpg.with_suffix('.webp')
        if fresh(jpg, out):
            continue
        im = ImageOps.exif_transpose(Image.open(jpg)).convert('RGB')
        # Les photos de fond (héros, villages) sont sous un voile sombre : une compression plus forte ne se voit pas
        # Un très léger lissage retire le grain des photos de téléphone : le fichier pèse moitié moins
        q = {'hero': 58, 'villes': 60}.get(d, 76)
        if d in ('hero', 'villes'):
            im = im.filter(ImageFilter.GaussianBlur(.5 if im.width > 1600 else .7))
        im.save(out, 'WEBP', quality=q, method=6)
        # Garder le WebP seulement s'il est nettement plus léger que le JPEG
        if out.stat().st_size > jpg.stat().st_size * .92:
            out.unlink()
            continue
        n += 1

for name, fx in HERO_FOCUS.items():
    src = ROOT / 'hero' / f'{name}.jpg'
    out = ROOT / 'hero' / f'{name}-m.webp'
    if fresh(src, out):
        continue
    im = Image.open(src).convert('RGB')
    w, h = im.size
    cw = round(h * 9 / 16)  # 864 x 1536, sans redimensionnement
    x = min(max(0, round(w * fx - cw / 2)), w - cw)
    im.crop((x, 0, x + cw, h)).filter(ImageFilter.GaussianBlur(.9)).save(out, 'WEBP', quality=50, method=6)
    n += 1

# Petites vignettes (400 px) pour les cartes et les téléphones
for jpg in sorted((ROOT / 'photos').glob('*.jpg')):
    if jpg.stem.endswith('-800'):
        continue
    out = jpg.with_name(jpg.stem + '-400.webp')
    if fresh(jpg, out):
        continue
    im = ImageOps.exif_transpose(Image.open(jpg)).convert('RGB')
    im.thumbnail((400, 400 * im.height // im.width), Image.LANCZOS)
    im.save(out, 'WEBP', quality=74, method=6)
    n += 1

print(f'{n} fichier(s) WebP créé(s)')
