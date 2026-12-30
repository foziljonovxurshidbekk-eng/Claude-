# Interyer materiallari: Poly Haven (CC0) suratlaridan
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np, sys
F,O=sys.argv[1:3]; op=lambda n,k:Image.open(f'{F}/{n}-{k}.webp').convert('RGB'); f=lambda im:np.asarray(im).astype(float)/255; img=lambda a:Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8'))
def save(n,c,nr,r,s=512):
    img(c).save(f'{O}/{n}-c.webp',quality=90); nr.save(f'{O}/{n}-n.webp',quality=90); img(np.stack([r]*3,2)).save(f'{O}/{n}-r.webp',quality=86)
def tone(c,mean,sat,con=1):  # rang o'rtachasi va to'yinganligi
    g=c.mean(2,keepdims=True); c=g+(c-g)*sat; m=c.mean((0,1)); return np.array(mean)+(c-m)*con
rough=lambda n:f(op(n,2))[:,:,1]
save('i_eman',tone(f(op('floor.oak',0)),(.66,.52,.39),.8,1.05),op('floor.oak',1),np.clip(rough('floor.oak')*.9,.3,.75))
save('i_archa',tone(f(op('floor.oak-herringbone',0)),(.60,.46,.33),.85,1.0),op('floor.oak-herringbone',1),np.clip(rough('floor.oak-herringbone')*.9,.3,.75))
save('i_eshik',tone(f(op('wall.oak',0)),(.62,.50,.39),.9,1.1),op('wall.oak',1),np.clip(rough('wall.oak'),.4,.7))
w=op('wall.plaster-clay',1); save('i_suvoq',tone(f(op('wall.plaster-clay',0)),(.90,.885,.86),.15,.35),w,np.full((512,512),.86))
# plitka: haqiqiy tosh suratidan kesilgan bo'laklar, orasida chok
rs=np.random.RandomState(3)
def tiles(name,nx,ny,mean,con,src,rough0,size=1024,sat=.5):
    big=np.asarray(img(tone(f(op(src,0)),mean,sat,con)).resize((1024,1024),Image.LANCZOS)).astype(float)/255; big=np.tile(big,(2,2,1)); c=np.zeros((size,size,3)); h=np.ones((size,size)); r=np.full((size,size),rough0)
    w,g=size//nx,size//ny
    for i in range(nx):
        for j in range(ny):
            a,b=rs.randint(0,1024,2); q=big[a:a+g,b:b+w]; q=q[::-1] if rs.rand()<.5 else q; c[j*g:j*g+g,i*w:i*w+w]=q*(1+rs.uniform(-.025,.025))
    d=3
    for i in range(nx): h[:,max(0,i*w-d):i*w+d]=0
    for j in range(ny): h[max(0,j*g-d):j*g+d,:]=0
    h[:,-d:]=0; h[-d:,:]=0; c[h==0]=np.array(mean)*.72; r[h==0]=.9
    e=np.asarray(Image.fromarray((h*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))).astype(float)/255; gy,gx=np.gradient(e); n=np.stack([-gx*3,gy*3,np.ones_like(e)],2); n/=np.linalg.norm(n,axis=2,keepdims=True)
    save(name,c,img(n*.5+.5),r)
tiles('i_plitka',2,2,(.76,.73,.68),.55,'wall.plaster-white',.34)      # 60x60, iliq kulrang
tiles('i_dahliz',2,1,(.70,.65,.57),.8,'wall.stone' if 0 else 'floor.concrete',.36,sat=.12)  # 60x120
tiles('i_kafel',2,4,(.87,.86,.84),.45,'wall.plaster-white',.2,sat=.2)   # devor kafeli 60x30
