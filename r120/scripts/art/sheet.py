import os; HERE=os.path.dirname(os.path.abspath(__file__))
import sys,glob,os
from PIL import Image,ImageDraw
d=sys.argv[1]; fs=sys.argv[3:] or sorted(glob.glob(f'{HERE}/{d}/*.png')); n=5; w,h=360,270
S=Image.new('RGB',(n*w,((len(fs)+n-1)//n)*h))
for i,f in enumerate(fs):
    im=Image.open(f if '/' in f else f'{HERE}/{d}/{f}.png').convert('RGB').resize((w,h)); ImageDraw.Draw(im).text((4,4),os.path.basename(f).replace('.png','')[:44],fill='yellow'); S.paste(im,(i%n*w,i//n*h))
S.save(sys.argv[2])
