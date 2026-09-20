import * as THREE from 'three';
import { MeshBVH, StaticGeometryGenerator } from 'three-mesh-bvh';

const EPSILON = 1e-5;
const _capsuleBox = new THREE.Box3();
const _trianglePoint = new THREE.Vector3();
const _capsulePoint = new THREE.Vector3();
const _pushDirection = new THREE.Vector3();
const _ray = new THREE.Ray();
const _down = new THREE.Vector3(0, -1, 0);

export class CollisionWorld {
  constructor(environment) {
    const generator = new StaticGeometryGenerator(environment);
    generator.attributes = ['position'];
    generator.useGroups = false;
    generator.applyWorldTransforms = true;

    const started = performance.now();
    this.geometry = generator.generate();
    this.geometry.boundsTree = new MeshBVH(this.geometry, {
      targetLeafSize: 12,
      setBoundingBox: true
    });
    this.buildMilliseconds = performance.now() - started;
    this.triangles = this.geometry.index
      ? this.geometry.index.count / 3
      : this.geometry.attributes.position.count / 3;

    this.mesh = new THREE.Mesh(
      this.geometry,
      new THREE.MeshBasicMaterial({
        color: 0x46e0ff,
        depthWrite: false,
        opacity: 0.12,
        side: THREE.DoubleSide,
        transparent: true,
        wireframe: true
      })
    );
    this.mesh.name = 'Jerusalem_BVH_Collision_Debug';
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
  }

  resolveCapsule(capsule, iterations = 3) {
    const totalCorrection = new THREE.Vector3();
    const contactNormal = new THREE.Vector3();
    let collided = false;

    for (let iteration = 0; iteration < iterations; iteration += 1) {
      _capsuleBox.makeEmpty();
      _capsuleBox.expandByPoint(capsule.start);
      _capsuleBox.expandByPoint(capsule.end);
      _capsuleBox.expandByScalar(capsule.radius);
      let correctedThisPass = false;

      this.geometry.boundsTree.shapecast({
        intersectsBounds: (box) => box.intersectsBox(_capsuleBox),
        intersectsTriangle: (triangle) => {
          const distance = triangle.closestPointToSegment(
            capsule.segment,
            _trianglePoint,
            _capsulePoint
          );
          if (distance >= capsule.radius - EPSILON) return false;

          const depth = capsule.radius - distance;
          _pushDirection.subVectors(_capsulePoint, _trianglePoint);
          if (_pushDirection.lengthSq() < EPSILON * EPSILON) {
            triangle.getNormal(_pushDirection);
          } else {
            _pushDirection.normalize();
          }

          const push = depth + EPSILON;
          capsule.start.addScaledVector(_pushDirection, push);
          capsule.end.addScaledVector(_pushDirection, push);
          totalCorrection.addScaledVector(_pushDirection, push);
          contactNormal.add(_pushDirection);
          correctedThisPass = true;
          collided = true;
          return false;
        }
      });

      if (!correctedThisPass) break;
    }

    if (contactNormal.lengthSq() > 0) contactNormal.normalize();
    return { collided, correction: totalCorrection, normal: contactNormal };
  }

  raycastDown(origin, maxDistance = Infinity) {
    _ray.origin.copy(origin);
    _ray.direction.copy(_down);
    const hit = this.geometry.boundsTree.raycastFirst(
      _ray,
      THREE.DoubleSide,
      0,
      maxDistance
    );
    if (!hit) return null;
    return {
      point: _ray.at(hit.distance, new THREE.Vector3()),
      distance: hit.distance,
      faceIndex: hit.faceIndex
    };
  }

  sampleGround(position, probeAbove, probeBelow, radius) {
    const offset = radius * 0.62;
    const offsets = [
      [0, 0],
      [offset, 0],
      [-offset, 0],
      [0, offset],
      [0, -offset]
    ];
    const heights = [];
    const origin = new THREE.Vector3();
    for (const [x, z] of offsets) {
      origin.set(position.x + x, position.y + probeAbove, position.z + z);
      const hit = this.raycastDown(origin, probeAbove + probeBelow);
      if (hit) heights.push(hit.point.y);
    }
    if (heights.length < 2) return null;
    heights.sort((a, b) => a - b);
    return {
      y: heights[Math.floor(heights.length / 2)],
      samples: heights.length
    };
  }

  testCapsule(capsule) {
    const clone = capsule.clone();
    const result = this.resolveCapsule(clone);
    return {
      valid: result.correction.length() < 0.08,
      correction: result.correction
    };
  }

  setDebugVisible(visible) {
    // Full scan wireframe is intentionally opt-in because it is dense.
    this.mesh.visible = visible;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.geometry.disposeBoundsTree?.();
    this.geometry.dispose();
  }
}
