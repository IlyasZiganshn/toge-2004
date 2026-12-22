"""Seamless material detail in linear space. One channel per surface family."""
from pathlib import Path
import numpy as np
from PIL import Image
rng=np.random.default_rng(2004)
n=512
y,x=np.mgrid[:n,:n]/n
def noise(w,h):
    v=rng.normal(size=(h,w))
    X,Y=x*w,y*h
    i,j=X.astype(int),Y.astype(int)
    a,b=X-i,Y-j
    def row(k):
        return v[k%h,i]*(1-a)+v[k%h,(i+1)%w]*a
    return row(j)*(1-b)+row(j+1)*b

grain=noise(512,512)
warp=noise(4,6)*.46+noise(7,10)*.21
wood=.78+.072*noise(8,135)+.042*grain+.053*np.sin(2*np.pi*83*y+warp*6)+.042*noise(3,15)
age=noise(9,9)*.048+np.minimum(0,noise(77,5)-.38)*.081
lime=.84+age+.049*grain+.04*noise(146,146)+.031*noise(4,5)
stone=.71+age+.072*grain+.085*noise(72,72)+.047*noise(9,13)
for name,v in [('cedar',wood),('render',lime),('masonry',stone)]:
    # Green drives roughness. Red drives bump height.
    field=np.stack((v,v,v),axis=2)
    Image.fromarray(np.clip(field*255,0,255).astype('uint8')).save(Path('src')/(name+'.webp'),quality=94)
