# Downloads the official ACE-Step 1.5 model files (MIT) and checks each against its published fingerprint.
# Run: python get_models.py <folder> acestep-v15-turbo Qwen3-Embedding-0.6B vae
import sys,os,json,hashlib,subprocess,urllib.request
REPO='ACE-Music/Ace-Step1.5'; REV='19671f406d603126926c1b7e2adc169acbcade22'; out=sys.argv[1]; UA='TheatreOfWar-build/1.0'
def ls(p): return json.load(urllib.request.urlopen(urllib.request.Request(f'https://huggingface.co/api/models/{REPO}/tree/{REV}/{p}',headers={'User-Agent':UA}),timeout=30))
bad=0
for d in sys.argv[2:]:
    for f in ls(d):
        if f['type']!='file': continue
        p=os.path.join(out,f['path']); os.makedirs(os.path.dirname(p),exist_ok=True)
        if not (os.path.exists(p) and os.path.getsize(p)==f['size']):
            subprocess.run(['curl','-sfL','--retry','4','-C','-','-A',UA,'-o',p,f"https://huggingface.co/{REPO}/resolve/{REV}/{f['path']}"],check=True)
        if f.get('lfs'):
            h=hashlib.sha256()
            with open(p,'rb') as s:
                for b in iter(lambda:s.read(1<<24),b''): h.update(b)
            good=h.hexdigest()==f['lfs']['oid']; bad+=not good; print('OK' if good else 'BAD',f['path'],flush=True)
            if not good: os.remove(p)
print('ALL',sys.argv[2:],flush=True)
sys.exit(1 if bad else 0)
