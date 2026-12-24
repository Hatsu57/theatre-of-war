"""Makes instrumental music with ACE-Step 1.5 (MIT licence, https://github.com/ace-step/ACE-Step-1.5).

Runs with or without a graphics card. Give it the folder of the ACE-Step repository, the folder of the
downloaded models, an output folder, and either one description or a JSON list of pieces:

  python make_music.py --ace ACE-Step-1.5 --models checkpoints --out music \
      --caption "solemn medieval lament, vielle and low choir" --seconds 60 --bpm 66 --key "D minor" --seed 7
  python make_music.py --ace ACE-Step-1.5 --models checkpoints --out music --list pieces.json
"""
import argparse, ctypes, gc, json, os, sys, time

ap = argparse.ArgumentParser()
ap.add_argument('--ace', required=True); ap.add_argument('--models', required=True); ap.add_argument('--out', default='music')
ap.add_argument('--caption', default=''); ap.add_argument('--name', default='piece'); ap.add_argument('--seconds', type=float, default=60)
ap.add_argument('--bpm', type=int, default=0); ap.add_argument('--key', default=''); ap.add_argument('--time', default=''); ap.add_argument('--seed', type=int, default=1)
ap.add_argument('--steps', type=int, default=8); ap.add_argument('--list', default=''); ap.add_argument('--only', default='')
a = ap.parse_args()

for k in ('ace', 'models', 'out'): setattr(a, k, os.path.abspath(getattr(a, k)))
os.environ.setdefault('ACESTEP_CHECKPOINTS_DIR', a.models)
os.environ.setdefault('HF_HUB_OFFLINE', '1'); os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1'); os.environ.setdefault('GRADIO_ANALYTICS_ENABLED', 'False')
sys.path.insert(0, a.ace); os.makedirs(a.out, exist_ok=True)
import torch
from acestep.handler import AceStepHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music

pieces = json.load(open(a.list)) if a.list else [dict(name=a.name, caption=a.caption, seconds=a.seconds, bpm=a.bpm, key=a.key, time=a.time, seed=a.seed)]
if a.only: pieces = [p for p in pieces if p['name'] in a.only.split(',')]
GPU = torch.cuda.is_available()
os.environ.setdefault('ACESTEP_VAE_DECODE_CHUNK_SIZE', '512' if GPU else '384')
dit = AceStepHandler()

def load():
    t = time.time()
    msg, ok = dit.initialize_service(project_root=a.ace, config_path='acestep-v15-turbo', device='cuda' if GPU else 'cpu', offload_to_cpu=GPU)
    print('READY' if ok else 'FAILED', round(time.time() - t), 's', '' if ok else msg, flush=True)
    if not ok: sys.exit(1)

if not GPU:
    # The text reader, the composing model and the sound decoder do not fit into 16 GB together: each is let go
    # as soon as its step is done, and read again for the next piece.
    def let_go(m):
        m.to('meta'); gc.collect()
        try: ctypes.CDLL('libc.so.6').malloc_trim(0)
        except (OSError, AttributeError): pass
    compose, decode = dit._execute_service_generate_diffusion, dit._decode_generate_music_pred_latents
    def compose_alone(*args, **kw): let_go(dit.text_encoder); return compose(*args, **kw)
    def decode_alone(*args, **kw): let_go(dit.model); return decode(*args, **kw)
    dit._execute_service_generate_diffusion, dit._decode_generate_music_pred_latents = compose_alone, decode_alone

load()
bad = 0
for n, p in enumerate(pieces):
    if n and not GPU: load()
    t = time.time()
    r = generate_music(dit, None, GenerationParams(
        caption=p['caption'], lyrics='[Instrumental]', instrumental=True, duration=float(p.get('seconds') or 60), bpm=p.get('bpm') or None,
        keyscale=p.get('key') or '', timesignature=str(p.get('time') or ''), inference_steps=a.steps, shift=3.0, seed=int(p.get('seed', 1)), thinking=False,
        use_cot_metas=False, use_cot_caption=False, use_cot_language=False),
        GenerationConfig(batch_size=1, use_random_seed=False, seeds=[int(p.get('seed', 1))], audio_format='flac'), save_dir=a.out)
    if not r.success or not r.audios: bad += 1; print('FAILED', p['name'], r.error, flush=True); continue
    src = r.audios[0]['path']; dst = os.path.join(a.out, p['name'] + os.path.splitext(src)[1]); os.replace(src, dst)
    import soundfile
    data, rate = soundfile.read(dst)
    loud = (abs(data).max(axis=1) > 0.002).nonzero()[0]        # the model leaves a few seconds of silence after the last note
    if len(loud): data = data[:loud[-1] + int(0.6 * rate)]
    soundfile.write(dst, data, rate); soundfile.write(os.path.join(a.out, p['name'] + '.mp3'), data, rate, format='MP3')
    print('MADE', dst, round(time.time() - t), 's', flush=True)
sys.exit(1 if bad else 0)
