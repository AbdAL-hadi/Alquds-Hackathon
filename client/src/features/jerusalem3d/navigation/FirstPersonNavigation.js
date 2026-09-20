import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const PLAYER_HEIGHT = 1.75;
const PLAYER_RADIUS = 0.3;
const EYE_HEIGHT = 1.67;
const STEP_HEIGHT = 0.24;
const GROUND_SNAP = 0.34;
const MAX_SUBSTEP = 0.1;
const MAX_DELTA = 0.05;
const TOUCH_LOOK_SENSITIVITY = 0.0035;
const TOUCH_PITCH_LIMIT = Math.PI / 2 - 0.1;

const _up = new THREE.Vector3(0, 1, 0);
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _beforeStart = new THREE.Vector3();
const _beforeEnd = new THREE.Vector3();
const _normalStart = new THREE.Vector3();
const _normalEnd = new THREE.Vector3();
const _actual = new THREE.Vector3();
const _intendedDirection = new THREE.Vector3();
const _verticalShift = new THREE.Vector3();

class PlayerCapsule {
  constructor() {
    this.radius = PLAYER_RADIUS;
    this.segment = new THREE.Line3(new THREE.Vector3(), new THREE.Vector3());
  }

  get start() { return this.segment.start; }
  get end() { return this.segment.end; }

  setFeet(position) {
    this.start.set(position.x, position.y + this.radius, position.z);
    this.end.set(position.x, position.y + PLAYER_HEIGHT - this.radius, position.z);
  }

  getFeet(target = new THREE.Vector3()) {
    return target.set(this.start.x, this.start.y - this.radius, this.start.z);
  }

  translate(offset) {
    this.start.add(offset);
    this.end.add(offset);
  }

  clone() {
    const result = new PlayerCapsule();
    result.start.copy(this.start);
    result.end.copy(this.end);
    return result;
  }
}

export class FirstPersonNavigation {
  constructor(camera, domElement, inputSource, scene) {
    this.camera = camera;
    this.inputSource = inputSource;
    this.controls = new PointerLockControls(camera, domElement);
    this.camera.rotation.order = 'YXZ';
    this.velocity = new THREE.Vector3();
    this.capsule = new PlayerCapsule();
    this.spawnFeet = new THREE.Vector3();
    this.collisionWorld = null;
    this.enabled = false;
    this.walkSpeed = 3.2;
    this.acceleration = 12;
    this.deceleration = 9;
    this.grounded = false;
    this.colliding = false;
    this.lastCollisionNormal = new THREE.Vector3();
    this.lastGroundProbe = { start: new THREE.Vector3(), end: new THREE.Vector3() };

    this.debugCapsule = new THREE.Mesh(
      new THREE.CapsuleGeometry(PLAYER_RADIUS, PLAYER_HEIGHT - PLAYER_RADIUS * 2, 8, 12),
      new THREE.MeshBasicMaterial({ color: 0xffc857, wireframe: true, depthTest: false })
    );
    this.debugCapsule.name = 'Player_Capsule_Debug';
    this.debugCapsule.renderOrder = 1000;
    this.debugCapsule.visible = false;
    scene.add(this.debugCapsule);

    const rayGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.debugGroundRay = new THREE.Line(
      rayGeometry,
      new THREE.LineBasicMaterial({ color: 0x63ff9e, depthTest: false })
    );
    this.debugGroundRay.renderOrder = 1000;
    this.debugGroundRay.visible = false;
    scene.add(this.debugGroundRay);

    this.debugNormal = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      0.8,
      0xff526b
    );
    this.debugNormal.visible = false;
    scene.add(this.debugNormal);
    this.debugVisible = false;
  }

  configure({ spawnFeet, collisionWorld }) {
    this.collisionWorld = collisionWorld;
    this.spawnFeet.copy(spawnFeet);
    this.reset();
  }

  isValidSpawn(feet, collisionWorld) {
    const candidate = new PlayerCapsule();
    candidate.setFeet(feet);
    const ground = collisionWorld.sampleGround(feet, 0.45, 0.65, PLAYER_RADIUS);
    return Boolean(ground) && collisionWorld.testCapsule(candidate).valid;
  }

  enter() {
    this.enabled = true;
    this.inputSource.setEnabled(true);
    if (this.inputSource.requiresPointerLock && !this.controls.isLocked) this.controls.lock();
  }

  exit() {
    this.enabled = false;
    this.inputSource.setEnabled(false);
    this.inputSource.reset();
    this.velocity.set(0, 0, 0);
    this.controls.unlock();
  }

  reset() {
    if (!this.collisionWorld) return;
    this.capsule.setFeet(this.spawnFeet);
    this.collisionWorld.resolveCapsule(this.capsule, 5);
    this.snapToGround(STEP_HEIGHT + 0.7, 1.2);
    this.velocity.set(0, 0, 0);
    this.camera.rotation.set(0, 0, 0, 'YXZ');
    this.updateCamera();
    this.updateDebugHelpers();
  }

  update(rawDelta) {
    if (!this.collisionWorld) return;
    const delta = Math.min(rawDelta, MAX_DELTA);
    if (!this.enabled || (this.inputSource.requiresPointerLock && !this.controls.isLocked)) {
      this.updateDebugHelpers();
      return;
    }

    applyTouchLook(this.camera, this.inputSource.consumeLookDelta());
    if (this.inputSource.consumeStopRequest()) this.velocity.set(0, 0, 0);

    const { forward, right } = this.inputSource.getAxes();
    this.camera.getWorldDirection(_forward);
    _forward.y = 0;
    if (_forward.lengthSq() > 0) _forward.normalize();
    _right.crossVectors(_forward, _up).normalize();
    _desired.set(0, 0, 0)
      .addScaledVector(_forward, forward)
      .addScaledVector(_right, right);
    if (_desired.lengthSq() > 1) _desired.normalize();

    const response = 1 - Math.exp(-this.acceleration * delta);
    const drag = Math.exp(-this.deceleration * delta);
    if (_desired.lengthSq() > 0) {
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, _desired.x * this.walkSpeed, response);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, _desired.z * this.walkSpeed, response);
    } else {
      this.velocity.x *= drag;
      this.velocity.z *= drag;
    }

    const distance = Math.hypot(this.velocity.x * delta, this.velocity.z * delta);
    const substeps = Math.max(1, Math.ceil(distance / MAX_SUBSTEP));
    const stepDelta = new THREE.Vector3(
      this.velocity.x * delta / substeps,
      0,
      this.velocity.z * delta / substeps
    );
    this.colliding = false;
    this.lastCollisionNormal.set(0, 0, 0);
    for (let i = 0; i < substeps; i += 1) this.moveSubstep(stepDelta);

    this.updateCamera();
    this.updateDebugHelpers();
  }

  moveSubstep(horizontalDelta) {
    _beforeStart.copy(this.capsule.start);
    _beforeEnd.copy(this.capsule.end);
    const feetBefore = this.capsule.getFeet(new THREE.Vector3());

    this.capsule.translate(horizontalDelta);
    const normalResult = this.collisionWorld.resolveCapsule(this.capsule);
    this.settleGround(feetBefore.y);
    const normalGrounded = this.grounded;
    _normalStart.copy(this.capsule.start);
    _normalEnd.copy(this.capsule.end);
    const normalProgress = this.horizontalProgress(_beforeStart, horizontalDelta);

    let usedStep = false;
    if (normalResult.collided && normalProgress < horizontalDelta.length() * 0.75) {
      this.capsule.start.copy(_beforeStart).addScaledVector(_up, STEP_HEIGHT).add(horizontalDelta);
      this.capsule.end.copy(_beforeEnd).addScaledVector(_up, STEP_HEIGHT).add(horizontalDelta);
      const stepResult = this.collisionWorld.resolveCapsule(this.capsule);
      const groundedStep = this.settleGround(feetBefore.y, STEP_HEIGHT + 0.04);
      const stepProgress = this.horizontalProgress(_beforeStart, horizontalDelta);
      const steppedFeet = this.capsule.getFeet(new THREE.Vector3());
      usedStep = groundedStep
        && steppedFeet.y <= feetBefore.y + STEP_HEIGHT + 0.03
        && stepProgress > normalProgress + 0.015;
      if (usedStep && stepResult.collided) this.recordCollision(stepResult);
    }

    if (!usedStep) {
      this.capsule.start.copy(_normalStart);
      this.capsule.end.copy(_normalEnd);
      this.grounded = normalGrounded;
      if (normalResult.collided) this.recordCollision(normalResult);
    }

    if (!this.grounded) {
      // Reject movement over scan holes or capture edges instead of falling.
      this.capsule.start.copy(_beforeStart);
      this.capsule.end.copy(_beforeEnd);
      this.velocity.set(0, 0, 0);
    }

    if (this.lastCollisionNormal.lengthSq() > 0 && Math.abs(this.lastCollisionNormal.y) < 0.65) {
      const intoWall = this.velocity.dot(this.lastCollisionNormal);
      if (intoWall < 0) this.velocity.addScaledVector(this.lastCollisionNormal, -intoWall);
    }
  }

  settleGround(previousFeetY, maxStepUp = STEP_HEIGHT) {
    const feet = this.capsule.getFeet(new THREE.Vector3());
    const ground = this.collisionWorld.sampleGround(
      feet,
      STEP_HEIGHT + 0.12,
      GROUND_SNAP + 0.12,
      PLAYER_RADIUS
    );
    this.lastGroundProbe.start.set(feet.x, feet.y + STEP_HEIGHT + 0.12, feet.z);
    this.lastGroundProbe.end.set(feet.x, feet.y - GROUND_SNAP - 0.12, feet.z);
    if (!ground || ground.y > previousFeetY + maxStepUp || ground.y < previousFeetY - GROUND_SNAP) {
      this.grounded = false;
      return false;
    }

    _verticalShift.set(0, ground.y - feet.y + 2e-4, 0);
    this.capsule.translate(_verticalShift);
    this.collisionWorld.resolveCapsule(this.capsule, 2);
    this.grounded = true;
    return true;
  }

  snapToGround(probeAbove, probeBelow) {
    const feet = this.capsule.getFeet(new THREE.Vector3());
    const ground = this.collisionWorld.sampleGround(feet, probeAbove, probeBelow, PLAYER_RADIUS);
    if (!ground) {
      this.grounded = false;
      return false;
    }
    _verticalShift.set(0, ground.y - feet.y + 2e-4, 0);
    this.capsule.translate(_verticalShift);
    this.collisionWorld.resolveCapsule(this.capsule, 3);
    this.grounded = true;
    return true;
  }

  horizontalProgress(start, intended) {
    _actual.subVectors(this.capsule.start, start);
    _actual.y = 0;
    if (intended.lengthSq() === 0) return 0;
    return Math.max(0, _actual.dot(_intendedDirection.copy(intended).normalize()));
  }

  recordCollision(result) {
    this.colliding = true;
    this.lastCollisionNormal.copy(result.normal);
  }

  updateCamera() {
    const feet = this.capsule.getFeet(new THREE.Vector3());
    this.camera.position.set(feet.x, feet.y + EYE_HEIGHT, feet.z);
  }

  setDebugVisible(visible) {
    this.debugVisible = visible;
    this.debugCapsule.visible = visible;
    this.debugGroundRay.visible = visible;
    this.debugNormal.visible = visible && this.lastCollisionNormal.lengthSq() > 0;
  }

  updateDebugHelpers() {
    const center = new THREE.Vector3().addVectors(this.capsule.start, this.capsule.end).multiplyScalar(0.5);
    this.debugCapsule.position.copy(center);
    const positions = this.debugGroundRay.geometry.attributes.position;
    positions.setXYZ(0, ...this.lastGroundProbe.start.toArray());
    positions.setXYZ(1, ...this.lastGroundProbe.end.toArray());
    positions.needsUpdate = true;
    if (this.lastCollisionNormal.lengthSq() > 0) {
      this.debugNormal.position.copy(center);
      this.debugNormal.setDirection(this.lastCollisionNormal);
    }
    this.debugNormal.visible = this.debugVisible && this.lastCollisionNormal.lengthSq() > 0;
  }

  getDebugState() {
    return {
      position: this.capsule.getFeet(new THREE.Vector3()),
      grounded: this.grounded,
      collision: this.colliding,
      debugVisible: this.debugVisible
    };
  }

  dispose() {
    this.exit();
    this.controls.dispose();
    for (const helper of [this.debugCapsule, this.debugGroundRay, this.debugNormal]) {
      helper.removeFromParent();
    }
    this.debugCapsule.geometry.dispose();
    this.debugCapsule.material.dispose();
    this.debugGroundRay.geometry.dispose();
    this.debugGroundRay.material.dispose();
    this.debugNormal.dispose();
    this.collisionWorld = null;
  }
}

export { EYE_HEIGHT, PLAYER_HEIGHT, PLAYER_RADIUS, STEP_HEIGHT };

export function applyTouchLook(camera, delta, sensitivity = TOUCH_LOOK_SENSITIVITY) {
  if (!delta || (delta.x === 0 && delta.y === 0)) return;
  camera.rotation.order = 'YXZ';
  camera.rotation.y -= delta.x * sensitivity;
  camera.rotation.x = THREE.MathUtils.clamp(
    camera.rotation.x - delta.y * sensitivity,
    -TOUCH_PITCH_LIMIT,
    TOUCH_PITCH_LIMIT
  );
}
