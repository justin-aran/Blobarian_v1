// Real shadows for the characters: arms on robes, hats on faces, figures on grass.
// Anything on layer 1 is drawn from the sun's point of view into one small map.
import * as THREE from 'three';
import { shared, sunDir } from './paint.js';
import { lite } from './touch.js';

const HALF = 4.5, SIZE = lite ? 1024 : 1536, RANGE = 30;

export class SunShadow {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE);
    this.target.depthTexture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType);
    this.camera = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, RANGE);
    this.camera.layers.set(1);
    this.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    shared.uShadowMap.value = this.target.depthTexture;
  }
  render(scene, centre) {
    if (lite && (this.skip = !this.skip) === false) return; // on a phone, thirty times a second is plenty
    const c = this.camera, r = this.renderer;
    c.position.copy(centre).addScaledVector(sunDir, RANGE / 2);
    c.position.y += 0.9;
    c.lookAt(c.position.x - sunDir.x, c.position.y - sunDir.y, c.position.z - sunDir.z);
    c.updateMatrixWorld();
    // Move in whole texels so edges do not shimmer while walking.
    const step = (HALF * 2) / SIZE, v = c.position.clone().applyQuaternion(c.quaternion.clone().invert());
    v.x = Math.round(v.x / step) * step; v.y = Math.round(v.y / step) * step;
    c.position.copy(v.applyQuaternion(c.quaternion));
    c.updateMatrixWorld();
    shared.uShadowMatrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    scene.overrideMaterial = this.material;
    r.setRenderTarget(this.target);
    r.render(scene, c);
    scene.overrideMaterial = null;
  }
}
