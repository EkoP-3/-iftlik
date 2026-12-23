import * as THREE from 'three';
import { Figure } from './figure';

/**
 * Nane Nine: mantar şapkalı, yuvarlak gözlüklü, çan etekli nine (tools/blender/nine.py).
 * Hareketleri ortaktır: bkz. Figure.
 */
export class Nine extends Figure {
  constructor() { super('nine'); }

  get position(): THREE.Vector3 { return this.root.position; }
}
