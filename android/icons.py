# launcher icons from the 3D render: Maryam's head on pink
from PIL import Image, ImageDraw
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
h=Image.open('../3d/out/hero.png'); box=(430,100,1120,790); head=h.crop(box)
def art(px,frac):
    o=Image.new('RGBA',(px,px)); n=round(px*frac); f=head.resize((n,n),Image.LANCZOS); o.alpha_composite(f,((px-n)//2,(px-n)//2)); return o
for d,k in dict(mdpi=1,hdpi=1.5,xhdpi=2,xxhdpi=3,xxxhdpi=4).items():
    art(round(108*k),.70).save(f'res/mipmap-{d}/ic_fg.png')
    n=round(48*k); b=Image.new('RGBA',(n*4,n*4)); ImageDraw.Draw(b).ellipse((0,0,n*4-1,n*4-1),fill='#ffa9cb'); m=b.copy(); m.alpha_composite(art(n*4,.86)); b=Image.composite(m,Image.new('RGBA',b.size),b.getchannel('A')); b.resize((n,n),Image.LANCZOS).save(f'res/mipmap-{d}/ic.png')
