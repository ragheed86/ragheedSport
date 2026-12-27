"""Turns the rendered pictures into what the app ships: python3 import.py <folder of renders> [fallback folder]"""
import json, os, sys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
# the dashed line: where the weight is in each position, as a share of the picture. Only the swing travels in a plain arc.
path = {'kettlebell-swing': [[0.08, 0.81], [0.56, 0.75], [0.95, 0.42]]}
names = sorted({f[:-4] for d in sys.argv[1:] for f in os.listdir(d) if f.endswith('.png')})
for n in names:
    d = next(d for d in sys.argv[1:] if os.path.exists(f'{d}/{n}.png'))
    im = Image.open(f'{d}/{n}.png').convert('L'); im = im.resize((720, 540), Image.LANCZOS) if im.width != 720 else im
    im.convert('RGB').save(f'{ROOT}/public/moves/{n}.webp', quality=62, method=6)
json.dump(path, open(f'{ROOT}/src/data/art.json', 'w'))
print(len(names), 'pictures')
