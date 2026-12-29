# out/*.png -> app/img/*.webp ; softens the wide floor haze under Maryam, keeps contact shadows
from PIL import Image
import numpy as np, glob, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
im=np.array(Image.open('out/hero.png')).astype(float); H,W=im.shape[:2]; a=im[...,3]; Y,X=np.mgrid[:H,:W]
a[(a<30)]=0
edge=np.clip(np.minimum(X,W-1-X)/170,0,1); edge=edge*edge*(3-2*edge); bot=np.clip((H-90-Y)/70,0,1)
fl=(Y>H*.70)&(a<150); a[fl]=(np.clip((a-50)*1.35,0,255)*edge*bot)[fl]; im[...,3]=a
h=Image.fromarray(im.astype('uint8')); bb=h.getbbox(); c=h.crop((0,bb[1]-10 if bb[1]>10 else 0,W,H-88))
c=c.resize((1100,round(1100*c.height/W)),Image.LANCZOS); c.save('../app/img/maryam.webp',quality=88,method=6); print(c.size)
for f in glob.glob('out/*.png'):
    n=os.path.basename(f)[:-4]
    if n!='hero': Image.open(f).resize((192,192),Image.LANCZOS).save(f'../app/img/{n}.webp',quality=86,method=6)
