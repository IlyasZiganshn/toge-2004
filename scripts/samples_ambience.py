"""Run with downloaded Higurashi_06c5856.ogg and Rain_(1).ogg as arguments."""
from pathlib import Path
import hashlib, io, sys
import numpy as np
import soundfile as sf

def vorbis(b):
    # Wikimedia's older Ogg files sometimes carry Skeleton metadata.
    serial=None
    output=bytearray()
    while b:
        n=b[26]
        size=27+n+sum(b[27:27+n])
        if b'vorbis' in b[:size] and not output:
            serial=b[14:18]
        if b[14:18]==serial:
            output+=b[:size]
        b=b[size:]
    return sf.read(io.BytesIO(output),always_2d=True)

def render(source,digest,name,start,length,cutoff):
    raw=Path(source).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==digest
    x,s=vorbis(raw)
    y=x[start*s:(start+length)*s].mean(1)
    # Fourier resampling and a gentle high-pass to suppress traffic rumble.
    rate=24000
    freq=np.fft.rfftfreq(len(y),1/s)
    taper=np.clip((min(rate,s)*.49-freq)/350,0,1)
    spectrum=np.fft.rfft(y)*taper*(1-1/(1+(freq/cutoff)**4))
    z=np.fft.irfft(spectrum,n=rate*length)
    overlap=round(rate*1.25)
    w=np.sin(np.linspace(0,np.pi/2,overlap))
    z[:overlap]=z[:overlap]*w+z[-overlap:]*w[::-1]
    z=z[:-overlap]
    z-=z.mean()
    z*=min(.13/z.std(),.95/abs(z).max())
    target=Path("src/samples")/("ambience"+name+".wav")
    target.parent.mkdir(exist_ok=True,parents=True)
    sf.write(target,z,rate,subtype='PCM_16')
    print(name,s,len(z)/rate,z.std(),abs(z[0]-z[-1]),np.quantile(abs(np.diff(z)),.99))

render(sys.argv[1],"e3ed5f72e564b19463b6623b50f63bbda21df86a48e3ba8ce310dcc29632c24e","Higurashi",23,16,1050)
render(sys.argv[2],"31efcbe952a3989a9276774e2d7be61a2dc98fdd785a94d1435fc19cda9a84d1","Rain",5,13,75)

