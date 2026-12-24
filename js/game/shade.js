// SHADE — a soft round shadow on the ground for everyone who does not cast a true one.
// True shadows are off on low detail, and in Giants mode only the nearest kinlings cast them.
import * as THREE from '../three.js';
import { groundHeight } from '../world/ground.js';

const _m = new THREE.Matrix4();

/* Each frame: begin(), put() for everyone who needs one, end(). */
export class Shade {
  constructor(scene, room) {
    const round = new THREE.CircleGeometry(0.5, 16);
    round.rotateX(-Math.PI / 2);
    this.m = new THREE.InstancedMesh(
      round,
      new THREE.MeshBasicMaterial({
        color: 0x14123a,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -6,
      }),
      room,
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 1;
    this.m.count = 0;
    this.room = room;
    this.n = 0;
    scene.add(this.m);
  }
  begin() {
    this.n = 0;
  }
  /* a shadow `wide` meters across, lying flat on the slope of the ground */
  put(x, z, wide) {
    if (this.n >= this.room) return;
    const h = wide / 2,
      west = groundHeight(x - h, z),
      east = groundHeight(x + h, z),
      north = groundHeight(x, z - h),
      south = groundHeight(x, z + h),
      y = (west + east + north + south) / 4 + 0.05;
    // prettier-ignore
    _m.set(
      wide,        0, 0,             x,
      east - west, 1, south - north, y,
      0,           0, wide,          z,
      0,           0, 0,             1,
    );
    _m.toArray(this.m.instanceMatrix.array, this.n++ * 16);
  }
  end() {
    this.m.count = this.n;
    this.m.visible = this.n > 0;
    if (this.n) this.m.instanceMatrix.needsUpdate = true;
  }
}
