// Four small changes to three.js r169, made while the website is built (node_modules stays untouched).
//
// 1. Shaders never freeze the page. three asks the graphics driver for a program's uniforms in the very frame that
//    first needs it, and the browser then waits until the driver has built it: on an integrated GPU under Windows that
//    was 10 to 20 seconds for a large one. While renderer.asyncShaders is set, an object whose shader is still being
//    built (in the background, on other threads) is left out of the picture instead, and renderer.skipped counts it.
// 2. A program is asked for its error text only if it failed: each question is a round trip to the browser's GPU process.
// 3. compileAsync no longer trips over a material that was thrown away while its shader was being built.
// 4. An object marked occluded (components/ground/view.js) is left out of the picture, but still casts its shadow.
const EDITS = [
  ['if ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) {', 'if ( object.occluded !== true && ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) ) {'],
  ['if ( renderer.debug.checkShaderErrors ) {\n\n\t\t\tconst programLog', 'if ( renderer.debug.checkShaderErrors && gl.getProgramParameter( program, gl.LINK_STATUS ) === false ) {\n\n\t\t\tconst programLog'],
  ['programReady = gl.getProgramParameter( program, COMPLETION_STATUS_KHR );',
    'const now = performance.now(); if ( now - ( this.askedAt || 0 ) < 30 ) return false; this.askedAt = now;\n\t\t\tprogramReady = gl.getProgramParameter( program, COMPLETION_STATUS_KHR ) !== false;'],
  ['const program = setProgram( camera, scene, geometry, material, object );\n', 'const program = setProgram( camera, scene, geometry, material, object );\n\t\t\tif ( program === null ) { _this.skipped ++; return; }\n'],
  ['let refreshProgram = false;\n\t\t\tlet refreshMaterial = false;', 'if ( _this.asyncShaders === true && ! program.isReady() ) return null;\n\n\t\t\tlet refreshProgram = false;\n\t\t\tlet refreshMaterial = false;'],
  ['if ( program.isReady() ) {', 'if ( program === undefined || program.isReady() ) {'],
  ['this.renderBufferDirect = function ( camera, scene, geometry, material, object, group ) {', 'this.asyncShaders = false; this.skipped = 0;\n\t\tthis.renderBufferDirect = function ( camera, scene, geometry, material, object, group ) {'],
];
export default function threePatch() {
  return {
    name: 'tow-three-patch', enforce: 'pre',
    transform(code, id) {
      if (!/three\/build\/three\.module\.js$/.test(id.split('?')[0])) return null;
      for (const [a, b] of EDITS) {
        if (code.split(a).length !== 2) throw new Error('three has changed: patch does not fit: ' + a.slice(0, 70));
        code = code.replace(a, () => b);
      }
      return { code, map: null };
    },
  };
}
