"""Prepara os logos dos times para o fundo escuro do jogo.
Uso: python3 -I tools/preparar_logos.py pasta-com-originais img/teams [folha.png]
Os originais têm o id do time como nome (sem extensão). Logo escuro de uma cor só fica claro;
logo escuro com outras cores ganha uma placa clara atrás."""
import sys, os
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1:3]
SIZE, CREAM = 160, (236, 232, 225)
os.makedirs(OUT, exist_ok=True)
kinds = {}
for k in sorted(os.listdir(SRC)):
    im = Image.open(os.path.join(SRC, k)).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox())
    im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    raw = im.tobytes()
    px = [raw[i:i + 3] for i in range(0, len(raw), 4) if raw[i + 3] > 128]
    light = sum(0.3 * r + 0.59 * g + 0.11 * b > 70 for r, g, b in px) / len(px)
    color = sum(max(p) - min(p) > 50 for p in px) / len(px)
    kinds[k] = 'normal'
    if light < 0.05 and color < 0.05:
        kinds[k] = 'claro'
        flat = Image.new('RGBA', im.size, CREAM + (255,))
        flat.putalpha(im.getchannel('A'))
        im = flat
    elif light < 0.4 or k == '100t':  # o "100T" preto sumiria
        kinds[k] = 'placa'
        im.thumbnail((SIZE - 36, SIZE - 36), Image.LANCZOS)
        tile = Image.new('RGBA', (SIZE, SIZE))
        ImageDraw.Draw(tile).rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), 14, fill=CREAM + (255,))
        tile.alpha_composite(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
        im = tile
    im.save(os.path.join(OUT, k + '.png'), optimize=True)
for kind in ('claro', 'placa'):
    print(kind, [k for k in kinds if kinds[k] == kind])
if len(sys.argv) > 3:
    ids = list(kinds); W = 15
    sheet = Image.new('RGB', (W * 100, (len(ids) // W + 1) * 112), '#1a2733'); d = ImageDraw.Draw(sheet)
    for i, k in enumerate(ids):
        im = Image.open(os.path.join(OUT, k + '.png')).convert('RGBA'); im.thumbnail((84, 84))
        x, y = i % W * 100, i // W * 112
        sheet.paste(im, (x + 8, y + 4), im); d.text((x + 8, y + 94), k, fill='white')
    sheet.save(sys.argv[3])
