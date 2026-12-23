"""Pass the downloaded original PDSounds Ogg and Y Racing Opus paths, in that order."""
import numpy as np, soundfile as sf, hashlib, sys, io
from pathlib import Path
dest=Path("src/samples")
dest.mkdir(exist_ok=True)
p=Path(sys.argv[1])
assert hashlib.sha256(p.read_bytes()).hexdigest()=="26af436299d50ece89864ab192f12ba55ed01ad62e50e4d1c28a82dc966ac044"
# Separate the Vorbis logical stream from its Ogg Skeleton metadata.
b=p.read_bytes()
out=bytearray()
while b:
 n=b[26];z=27+n+sum(b[27:27+n])
 if b'vorbis' in b[:z] and not out:serial=b[14:18]
 if 'serial' in locals() and b[14:18]==serial:out+=b[:z]
 b=b[z:]
x,s=sf.read(io.BytesIO(out),always_2d=True)
x=x.mean(1)
def save(name,y,fade=.01,release=.04,rate=44100,loop=False):
 y=y.copy()
 y-=y.mean()
 if not loop:
  for a,t in [(y,fade),(y[::-1],release)]:
   n=int(t*rate)
   a[:n]*=.5-.5*np.cos(np.linspace(0,np.pi,n))
 y*=min(.15/y.std(),.92/abs(y).max())
 sf.write(dest/(name+'.wav'),y,rate,subtype="PCM_16")
 print(name, len(y)/rate, round(y.std(),3))
assert s==44100
for name,a,b in [('key',14.65,14.96),('crank',14.96,15.87),('catch',15.87,17.38),('buckle',6.28,7.32)]:
 save(name,x[round(s*a):round(s*b)],.004,.15 if name=='catch' else .015)
p=Path(sys.argv[2])
assert hashlib.sha256(p.read_bytes()).hexdigest()=="f384be463628c3a2775d6f6d2ff72cc8dfc9936a09865952c5ea7656bf74dd53"
x,s=sf.read(str(p),always_2d=True)
x=x.mean(1)
for hz,t,track in [
 (95,43,[101,100,99,98,97,97,96,95,94,94,92,92,91,91,90,88]),
 (140,63.75,[152,150,147,145,143,142,140,139,136,135,134,133,132,133]),
 (180,62,[196,194,189,186,181,177,175,171,169,166,163]),
 (210,61.125,[215,219,213,212,207,203,200,196,194])
]:
 start=int(t*s)
 y=x[start:start+len(track)*s//8]
 knots=np.arange(len(track))*.125+.0625
 times=np.arange(len(y))/s
 freq=np.polyval(np.polyfit(knots,track,2),times)
 phase=np.cumsum(freq)/s
 blend=int(.105*s)
 cycles=int((phase[-1]-hz*.105)/4)*4
 length=int(round(cycles*s/hz))
 q=np.arange(length+blend)*cycles/length
 sound=np.interp(q,phase,y)
 w=.5-.5*np.cos(np.linspace(0,np.pi,blend))
 sound[:blend]=sound[:blend]*w+sound[length:]*(1-w)
 save("coast"+str(hz),sound[:length],rate=s,loop=True)

