"""Pass the Y Racing Opus file and domasx2 loop_0.wav. Requires soundfile and numpy."""
import soundfile as sf,numpy as np,sys
from pathlib import Path
out=Path('src')
x,sr=sf.read(sys.argv[1],always_2d=True)
x=x.mean(1)
def loop(y,rate,name):
 n=int(rate*.059)
 w=.5-.5*np.cos(np.linspace(0,np.pi,n))
 y[:n]=y[:n]*w+y[-n:]*(1-w)
 y=y[:-n]-np.mean(y)
 y*=min(.18/np.std(y),.96/max(abs(y)))
 sf.write(out/(name+'.wav'),y,rate)
# Flatten the recorded acceleration in crank angle space before crossfading.
for start,end,hz,slope in [(104,104.56,150,61),(104.53,105.15,185,66),(106.99,107.99,202,29),(108,109.06,232,29)]:
 t=np.arange(int(sr*start),int(sr*end))/sr
 phase=np.cumsum(hz+slope*(t-t.mean()))/sr
 cycles=int(phase[-1]-hz*.06)//4*4
 grid=np.arange(round(24000*cycles/hz)+int(24000*.059))*hz/24000
 loop(np.interp(grid,phase,x[int(sr*start):int(sr*end)]),24000,'vtec'+str(hz))
y,rate=sf.read(sys.argv[2],always_2d=True)
loop(y.mean(1),rate,'idle')
