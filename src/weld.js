// Phones only: a whole figure drawn in one go. Its pieces stay where they are, unseen, and are moved as ever;
// this reads off where each has got to and draws them all together. Paints may still change at any time.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonFrag, toonVert } from './paint.js';

const PIECES = 40, PAINTS = 12, built = new Map(), row = new THREE.Vector3();
const bare = (g, piece, paint) => {
  let q = g.clone(); for (const k in q.attributes) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (!q.index) q = mergeVertices(q, 1e-5);
  const n = q.attributes.position.count, tag = new Float32Array(n * 2); for (let i = 0; i < n; i++) { tag[i * 2] = piece; tag[i * 2 + 1] = paint; } q.setAttribute('aPart', new THREE.BufferAttribute(tag, 2)); return q;
};
const castVert = `attribute vec2 aPart; uniform vec4 uPieces[PIECES * 3];
  void main() { int i = int(aPart.x + 0.5) * 3; vec4 p = vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(dot(uPieces[i], p), dot(uPieces[i + 1], p), dot(uPieces[i + 2], p), 1.0); }`;

// skip: parts that may come off. Pieces with a pattern laid out over them (a face, a woven hem) are drawn by themselves
export function weld(root, skip = []) {
  const off = new Set(skip.filter(Boolean)), piles = new Map(), made = []; root.updateMatrixWorld(true);
  const walk = (o) => {
    if (off.has(o)) return; const m = o.material, u = m?.uniforms;
    if (o.isMesh && u?.uShade && !m.defines.FACE && !(u.uHem.value.y > 0) && !(u.uWeave.value > 0) && !(u.uCloth.value > 0) && o.matrixWorld.determinant() > 0) { const k = `${!!m.defines.SOUL}/${m.side}`; if (!piles.has(k)) piles.set(k, [[]]); const l = piles.get(k); if (l.at(-1).length >= PIECES) l.push([]); l.at(-1).push(o); }
    o.children.forEach(walk);
  };
  walk(root);
  for (const list of [...piles.values()].flat()) {
    const paints = [...new Set(list.map((o) => o.material))]; if (list.length < 2 || paints.length > PAINTS) continue;
    const small = list.length <= 16 && paints.length <= 6, P = small ? 16 : PIECES, Q = small ? 6 : PAINTS; // two sizes, so spirits send no more than they need
    const key = list.map((o) => `${o.geometry.uuid}${paints.indexOf(o.material)}`).join(); if (!built.has(key)) built.set(key, mergeGeometries(list.map((o, i) => bare(o.geometry, i, paints.indexOf(o.material))))); // spirits of a kind share theirs
    const geo = built.get(key), first = paints[0], pieces = { value: new Float32Array(P * 12) }, pots = { value: new Float32Array(Q * 20) };
    const paint = new THREE.ShaderMaterial({ uniforms: { ...first.uniforms, uPieces: pieces, uPots: pots }, defines: { ...first.defines, WELD: 1, PIECES: P, PAINTS: Q }, vertexShader: toonVert, fragmentShader: toonFrag, side: first.side });
    const cast = new THREE.ShaderMaterial({ uniforms: { uPieces: pieces }, defines: { PIECES: P }, vertexShader: castVert, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide, colorWrite: false }); cast.allowOverride = false;
    const place = () => { // where every piece is now. What is hidden shrinks to nothing
      const d = pieces.value;
      list.forEach((o, i) => { let seen = true; for (let q = o; q && q !== root; q = q.parent) if (!q.visible) { seen = false; break; } const e = o.matrixWorld.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[i * 12 + r * 4 + c] = seen ? e[c * 4 + r] : 0; });
    };
    const dip = () => {
      const d = pots.value; paints.forEach((m, i) => { const u = m.uniforms, put = (j, c, w) => { const at = i * 20 + j * 4; d[at] = c.r; d[at + 1] = c.g; d[at + 2] = c.b; d[at + 3] = w; };
        put(0, u.uShade.value, u.uTexture.value); put(1, u.uLit.value, u.uAlwaysLit.value); put(2, u.uGlow.value, u.uFold.value); put(3, u.uSoul?.value ?? u.uGlow.value, u.uEmit.value); put(4, u.uSoulPale?.value ?? u.uGlow.value, (u.uHemless?.value ?? 0) * 4 + Math.min(u.uFlash.value, 2)); }); // two in one
    };
    const body = new THREE.Mesh(geo, paint), shade = new THREE.Mesh(geo, cast);
    body.onBeforeRender = () => { place(); dip(); paint.uniformsNeedUpdate = true; }; shade.onBeforeRender = () => { place(); cast.uniformsNeedUpdate = true; };
    body.frustumCulled = shade.frustumCulled = false; shade.layers.set(1); shade.layers.enable = () => {};
    for (const o of list) { o.isMesh = false; o.layers.mask = 0; }
    root.add(body, shade); made.push(paint, cast);
  }
  return made;
}
