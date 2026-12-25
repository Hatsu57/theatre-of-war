// Loads packed assets from data/<name>.js (see scripts/pack-assets.mjs). Works over http(s) and
// from file://. Each asset is loaded once; concurrent requests share the same promise.
const pending = new Map();
const base = (() => {
  // Resolve relative to the page, so the app also works from a sub-folder.
  const u = new URL('.', document.baseURI);
  return u.href;
})();

function store() {
  window.__TWA = window.__TWA || {};
  return window.__TWA;
}

/** Raw payload (data: URL or base64 string). */
export function loadAsset(name) {
  const s = store();
  if (s[name] !== undefined) return Promise.resolve(s[name]);
  // One-file build: assets are embedded as <script type="application/json" id="twa-NAME"> blocks.
  const embedded = document.getElementById(`twa-${name}`);
  if (embedded) {
    try { return Promise.resolve((s[name] = JSON.parse(embedded.textContent))); } catch (e) { return Promise.reject(e); }
  }
  // A host may group several assets into one file: window.__TOW_ALIAS maps an asset name to
  // the file (under data/) that registers it.
  const file = (window.__TOW_ALIAS && window.__TOW_ALIAS[name]) || name;
  if (!pending.has(file)) {
    const p = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = `${base}data/${file}.js`;
      el.async = true;
      el.onload = () => { el.remove(); resolve(); };
      el.onerror = () => { el.remove(); pending.delete(file); reject(new Error(`asset ${file} could not be loaded`)); };
      document.head.appendChild(el);
    });
    pending.set(file, p);
  }
  return pending.get(file).then(() => {
    const v = store()[name];
    if (v === undefined) { pending.delete(file); throw new Error(`asset ${name} did not register`); }
    return v;
  });
}

/** Frees the payload string once it has been decoded. */
export function releaseAsset(name) {
  const s = store();
  delete s[name];
  pending.delete((window.__TOW_ALIAS && window.__TOW_ALIAS[name]) || name);
}

export async function loadImageAsset(name, { keep = false } = {}) {
  const url = await loadAsset(name);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  if (!keep) releaseAsset(name);
  return img;
}

export async function loadGzipAsset(name) {
  const b64 = await loadAsset(name);
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  releaseAsset(name);
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
