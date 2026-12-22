"""Usage: python scripts/check-audio-export.py path/to/toge-2004-recording.mp4
Requires FFmpeg/ffprobe (no third-party Python modules). Checks the actual
downloaded Recorder product, not live Web Audio analyser numbers. For long
clips examines the first 12 seconds. A pass is not a hardware FPS benchmark.
"""
import array,argparse,json,math,subprocess
from pathlib import Path
a=argparse.ArgumentParser();a.add_argument('recording',type=Path);args=a.parse_args();f=str(args.recording)
def run(*argv):return subprocess.check_output(list(argv))
m=json.loads(run('ffprobe','-v','error','-show_streams','-of','json',f))
v=next(s for s in m['streams'] if s['codec_type']=='video');au=next(s for s in m['streams']if s['codec_type']=='audio')
pcm=array.array('f');pcm.frombytes(run('ffmpeg','-v','error','-i',f,'-t','12','-vn','-ac','2','-ar','48000','-f','f32le','-'))
def db(x):return round(20*math.log10(max(1e-8,x)),2)
raw=run('ffmpeg','-v','error','-i',f,'-t','12','-an','-vf','scale=72:40,format=gray','-fps_mode','passthrough','-f','rawvideo','-')
samples=[raw[i:i+2880]for i in range(0,len(raw),2880)if i+2880<=len(raw)]
valid=sum(max(s)-min(s)>8 and sum(s)/len(s)>3 for s in samples);peak=max(map(abs,pcm),default=0);rms=math.sqrt(sum(x*x for x in pcm)/max(1,len(pcm)))
print(json.dumps({'size':[v['width'],v['height']],'codec':v['codec_name'],'audio':au['codec_name'],'channels':au['channels'],'frames':len(samples),'nonblack':valid,'distinct':len(set(samples)),'audioRMSdBFS':db(rms),'peakdBFS':db(peak),'clippedSamples':sum(abs(x)>=.999 for x in pcm)},indent=2))
assert au['channels']==2 and (v['width'],v['height'])==(1920,1080) and valid>=2 and len(set(samples))>=2 and rms>.0007 and peak<.999
