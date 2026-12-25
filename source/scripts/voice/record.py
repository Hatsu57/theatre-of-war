"""Records every script: one mp3 per battle, and the second at which each line starts. Only battles whose words changed.
python3 scripts/voice/record.py 0 1      (or "0 2" and "1 2" at the same time in two windows)
Needs: pip install kokoro-onnx onnxruntime numpy; ffmpeg; and the voice model Kokoro-82M (Apache-2.0) in scripts/voice/work
as k.onnx and voices.bin (files kokoro-v1.0.onnx and voices-v1.0.bin of github.com/thewh1teagle/kokoro-onnx, Releases)."""
import json,sys,os,subprocess,numpy as np,onnxruntime as ort
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)),'work','out'),exist_ok=True); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'work'))
from kokoro_onnx import Kokoro
part,parts=int(sys.argv[1]),int(sys.argv[2])
o=ort.SessionOptions(); o.intra_op_num_threads=1
k=Kokoro.from_session(ort.InferenceSession('k.onnx',o,providers=['CPUExecutionProvider']),'voices.bin')
S=json.load(open('script.json'))
for n,s in enumerate(S):
    if n%parts!=part: continue
    j=f"out/{s['id']}.json"
    if os.path.exists(j) and json.load(open(j))['k']==s['key']: continue
    t=0; at=[]; buf=[]; sr=24000
    for l in s['lines']:
        a,sr=k.create(l[0].upper()+l[1:],voice='bm_george',speed=1.05,lang='en-gb')
        nz=np.flatnonzero(np.abs(a)>0.004); a=a[max(0,nz[0]-600):nz[-1]+1800] if len(nz) else a
        at.append(round(t/sr,2)); gap=np.zeros(int(sr*0.32),np.float32); buf+=[a.astype(np.float32),gap]; t+=len(a)+len(gap)
    x=np.concatenate(buf); m=f"out/{s['id']}.mp3"
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','highpass=f=60,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-17:TP=-1.5:LRA=9','-ar','24000','-b:a','32k',m],input=x.tobytes(),check=True)
    json.dump({'k':s['key'],'t':at,'d':round(t/sr,2)},open(j,'w')); print(n,s['id'],round(t/sr),flush=True)
print('done')
