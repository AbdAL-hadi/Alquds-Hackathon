import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { CombinedInput } from '../src/features/jerusalem3d/navigation/CombinedInput.js';
import { applyTouchLook } from '../src/features/jerusalem3d/navigation/FirstPersonNavigation.js';
import { TouchInput } from '../src/features/jerusalem3d/navigation/TouchInput.js';

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
}

class FakeElement {
  constructor(rect = { left: 0, top: 0, width: 120, height: 120 }) {
    this.rect = rect;
    this.listeners = new Map();
    this.style = {};
    this.classList = new FakeClassList();
    this.captured = new Set();
  }
  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }
  removeEventListener(type, listener) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((item) => item !== listener));
  }
  dispatch(type, values) {
    const event = {
      pointerType: 'touch',
      preventDefault() {},
      stopPropagation() {},
      ...values
    };
    for (const listener of this.listeners.get(type) || []) listener(event);
  }
  getBoundingClientRect() { return this.rect; }
  setPointerCapture(id) { this.captured.add(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
}

test('3D Tour is wired into app navigation and immersive nav visibility', async () => {
  const [main, bottomNav, feature, css] = await Promise.all([
    readFile(new URL('../src/main.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/BottomNav.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/features/jerusalem3d/Jerusalem3D.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/features/jerusalem3d/jerusalem3d.css', import.meta.url), 'utf8')
  ]);
  assert.match(bottomNav, /\['tour3d', '3D Tour', Tour3DIcon\]/);
  assert.match(main, /view === 'tour3d'/);
  assert.match(main, /!jerusalemImmersive && <BottomNav/);
  assert.match(main, /app-shell--jerusalem-immersive/);
  assert.match(feature, /Jerusalem3DLanding/);
  assert.match(feature, /Jerusalem3DExperience/);
  assert.match(css, /\.jerusalem3d--immersive/);
  assert.match(css, /\.jerusalem3d--immersive\s*\{[^}]*width:\s*min\(900px,\s*90vw,\s*142\.222vh\)[^}]*aspect-ratio:\s*16\s*\/\s*9/s);
  assert.match(css, /max-width:\s*699px[^}]+orientation:\s*portrait[\s\S]*?\.jerusalem3d--immersive\s*\{[^}]*aspect-ratio:\s*4\s*\/\s*5/s);
  assert.match(css, /\.jerusalem3d__orientation-hint/);
  assert.match(css, /\.app-shell--jerusalem-immersive\s*\{[^}]*background:\s*var\(--color-green-deep\)/s);
  assert.match(css, /orientation:\s*landscape[\s\S]*?\.jerusalem3d--immersive\s*\{[^}]*safe-area-inset-top[^}]*safe-area-inset-right[^}]*safe-area-inset-bottom[^}]*safe-area-inset-left[^}]*width:\s*auto[^}]*height:\s*auto/s);
  assert.doesNotMatch(css, /(^|\n)\s*(body|html|canvas|button|h1|p)\s*\{/);
});

test('all glTF dependencies exist and the textured scan is intact', async () => {
  const modelUrl = new URL('../public/models/jerusalem-old-city/scene.gltf', import.meta.url);
  const gltf = JSON.parse(await readFile(modelUrl, 'utf8'));
  const uris = [...gltf.buffers.map((item) => item.uri), ...gltf.images.map((item) => item.uri)];
  assert.equal(uris.length, 16);
  assert.equal(gltf.images.length, 15);
  assert.equal(gltf.textures.length, 15);
  assert.equal(gltf.materials.filter((material) => material.pbrMetallicRoughness?.baseColorTexture).length, 15);
  for (const uri of uris) {
    const resource = new URL(uri, modelUrl);
    assert.ok((await stat(resource)).size > 0, `${uri} should exist and be non-empty`);
  }
  const triangleCount = gltf.meshes.reduce((total, mesh) => total + mesh.primitives.reduce((meshTotal, primitive) => {
    const accessor = gltf.accessors[primitive.indices];
    return meshTotal + accessor.count / 3;
  }, 0), 0);
  assert.equal(triangleCount, 857722);
});

test('touch joystick and look retain independent pointer IDs', () => {
  const canvas = new FakeElement({ left: 0, top: 0, width: 390, height: 844 });
  const joystick = new FakeElement();
  const knob = new FakeElement();
  const touch = new TouchInput({ viewElement: canvas, joystickElement: joystick, knobElement: knob });
  touch.setEnabled(true);
  joystick.dispatch('pointerdown', { pointerId: 11, clientX: 60, clientY: 4 });
  assert.ok(touch.getAxes().forward > 0.99);
  canvas.dispatch('pointerdown', { pointerId: 22, clientX: 250, clientY: 420 });
  canvas.dispatch('pointermove', { pointerId: 22, clientX: 284, clientY: 398 });
  assert.deepEqual(touch.consumeLookDelta(), { x: 34, y: -22 });
  assert.ok(touch.getAxes().forward > 0.99);
  joystick.dispatch('pointerup', { pointerId: 11, clientX: 60, clientY: 4 });
  assert.deepEqual(touch.getAxes(), { forward: 0, right: 0 });
  assert.equal(touch.consumeStopRequest(), true);

  const desktop = { getAxes: () => ({ forward: 1, right: -.5 }), reset() {} };
  const combined = new CombinedInput(desktop, touch, true);
  assert.equal(combined.requiresPointerLock, false);
  combined.setTouchMode(false);
  assert.deepEqual(combined.getAxes(), { forward: 1, right: -.5 });
  const camera = new THREE.PerspectiveCamera();
  applyTouchLook(camera, { x: 50, y: 100000 });
  assert.ok(camera.rotation.y < 0);
  assert.ok(camera.rotation.x > -Math.PI / 2 && camera.rotation.x < Math.PI / 2);
  touch.dispose();
  assert.equal([...canvas.listeners.values()].flat().length, 0);
  assert.equal([...joystick.listeners.values()].flat().length, 0);
});

test('Three.js scene owns explicit mount and unmount cleanup', async () => {
  const scene = await readFile(new URL('../src/features/jerusalem3d/three/JerusalemScene.js', import.meta.url), 'utf8');
  assert.match(scene, /new THREE\.PerspectiveCamera\(70,/);
  for (const required of [
    'cancelAnimationFrame(frameId)',
    "removeEventListener('resize', resize)",
    'navigation.dispose()',
    'touchInput.dispose()',
    'desktopInput.dispose()',
    'collisionWorld?.dispose()',
    'renderer.dispose()'
  ]) assert.ok(scene.includes(required), `cleanup should include ${required}`);
  assert.ok(!scene.includes('renderer.forceContextLoss()'), 'Strict Mode cleanup must not invalidate the canvas WebGL context before remount');
  assert.match(scene, /if \(touchMode\) navigation\.enter\(\)/, 'desktop pointer lock must wait for a direct user gesture');
});
