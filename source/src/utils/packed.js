// Decodes the gzip + base64 data modules produced by the build scripts.
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function unpack(b64) {
  const bytes = base64ToBytes(b64);
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the bundled map data (DecompressionStream missing). Please use a current browser.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(stream).text();
  return JSON.parse(text);
}

/** Undo the delta encoding used for coordinate rings (hundredths of a degree). */
export function decodeRing(arr) {
  const out = new Array(arr.length / 2);
  let x = 0, y = 0;
  for (let i = 0, k = 0; i < arr.length; i += 2, k++) {
    if (i === 0) { x = arr[0]; y = arr[1]; } else { x += arr[i]; y += arr[i + 1]; }
    out[k] = [x / 100, y / 100];
  }
  return out;
}
