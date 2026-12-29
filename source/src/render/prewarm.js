// Builds the shaders of things before they are shown, in the background.
import * as THREE from 'three';

let rt = null;
/**
 * Resolves once every shader of `obj` is built. Everything here is drawn into a linear picture first and only then
 * brought to the screen (RenderPipeline.js), and three makes a different shader for each of the two: so a target must be
 * set while compiling, or the driver builds a set that is never used and then the right one in the first frame.
 */
export async function prewarm(gl, obj, camera, scene = null) {
  if (!gl.compileAsync) return;
  rt ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const was = gl.getRenderTarget(), face = gl.getActiveCubeFace(), mip = gl.getActiveMipmapLevel();
  gl.setRenderTarget(rt); let p;
  try { p = gl.compileAsync(obj, camera, scene); } finally { gl.setRenderTarget(was, face, mip); }
  await p;
}
