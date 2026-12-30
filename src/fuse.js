// Phones choke on many small things to draw, not on big ones. This joins a figure's still pieces, joint by joint and paint by paint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const plain = (g) => { const q = g.index ? g.toNonIndexed() : g.clone(); for (const k in q.attributes) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; };

// keep: pieces that move by themselves. Paints with a pattern laid out over one piece (a face, a woven hem) stay whole too
export function fuse(root, keep = []) {
  const own = new Set(keep.flat().filter(Boolean)), joints = [];
  root.traverse((o) => { if (!own.has(o)) joints.push(o); });
  for (const joint of joints) {
    const piles = new Map();
    for (const o of joint.children) {
      const u = o.material?.uniforms; if (!o.isMesh || own.has(o) || o.children.length || !o.visible || !u?.uHem || u.uHem.value.y > 0 || u.uWeave.value > 0 || o.material.defines.FACE) continue;
      if (!piles.has(o.material)) piles.set(o.material, []); piles.get(o.material).push(o);
    }
    for (const [paint, list] of piles) {
      if (list.length < 2) continue;
      const one = new THREE.Mesh(mergeGeometries(list.map((o) => { o.updateMatrix(); return plain(o.geometry).applyMatrix4(o.matrix); })), paint); one.layers.mask = list[0].layers.mask; joint.add(one);
      for (const o of list) { joint.remove(o); o.geometry.dispose(); }
    }
  }
}

// Hanging cloth moves in the wind by where it hangs, so it is drawn as many copies of one strip
export function flock(root, paints) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), piles = new Map(), all = [];
  root.traverse((o) => { if (o.isMesh && paints.has(o.material)) all.push(o); });
  for (const o of all) { const k = `${o.material.id}/${o.geometry.attributes.position.count}`; if (!piles.has(k)) piles.set(k, []); piles.get(k).push(o); }
  for (const list of piles.values()) {
    const m = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length); m.frustumCulled = false;
    list.forEach((o, i) => { m.setMatrixAt(i, o.matrixWorld.clone().premultiply(back)); o.removeFromParent(); if (i) o.geometry.dispose(); }); root.add(m);
  }
}
