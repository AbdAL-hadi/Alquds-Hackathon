import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CollisionWorld } from '../navigation/CollisionWorld.js';
import { CombinedInput } from '../navigation/CombinedInput.js';
import { DesktopInput } from '../navigation/DesktopInput.js';
import {
  EYE_HEIGHT,
  FirstPersonNavigation,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  STEP_HEIGHT
} from '../navigation/FirstPersonNavigation.js';
import { TouchInput } from '../navigation/TouchInput.js';

export const JERUSALEM_MODEL_PATH = 'models/jerusalem-old-city-optimized/scene.gltf';
export const JERUSALEM_MODEL_URL = `${import.meta.env.BASE_URL}${JERUSALEM_MODEL_PATH}`;

function getRenderPixelRatio(touchMode) {
  return Math.min(window.devicePixelRatio || 1, touchMode ? 1.5 : 2);
}

function disposeVisualModel(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root?.traverse((object) => {
    if (!object.isMesh) return;
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of objectMaterials) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  root?.removeFromParent();
}

function inspectModel(root, renderer, onError) {
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  let texturedMaterials = 0;
  let missingTextureMaterials = 0;
  const textures = new Set();
  root.traverse((object) => {
    if (!object.isMesh) return;
    meshes += 1;
    const geometry = object.geometry;
    const count = geometry.index ? geometry.index.count : geometry.attributes.position?.count || 0;
    triangles += Math.floor(count / 3);
    vertices += geometry.attributes.position?.count || 0;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material?.map) {
        material.map.colorSpace = THREE.SRGBColorSpace;
        material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        textures.add(material.map);
        texturedMaterials += 1;
      } else {
        missingTextureMaterials += 1;
        console.warn(`[Jerusalem] Mesh "${object.name}" has no base-color texture.`, material);
      }
      if (material) material.needsUpdate = true;
    }
  });
  if (texturedMaterials === 0) onError('The scan loaded without its real textures. Please check texture paths.');
  return { meshes, vertices, triangles, uniqueTextures: textures.size, texturedMaterials, missingTextureMaterials };
}

function findWalkableStart(world, bounds, navigation) {
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const candidates = [];
  for (let xi = -2; xi <= 2; xi += 1) {
    for (let zi = -3; zi <= 3; zi += 1) {
      const x = center.x + xi * size.x * 0.09;
      const z = center.z + zi * size.z * 0.075;
      const hit = world.raycastDown(new THREE.Vector3(x, bounds.max.y + 5, z), size.y + 20);
      if (hit) candidates.push({ x, y: hit.point.y, z });
    }
  }
  if (!candidates.length) return new THREE.Vector3(center.x, bounds.min.y + 1, center.z);
  candidates.sort((a, b) => a.y - b.y);
  const lowSurface = candidates[Math.floor(candidates.length * 0.18)].y;
  const preferred = candidates
    .filter((point) => point.y <= lowSurface + 1.25)
    .sort((a, b) => Math.hypot(a.x - center.x, a.z - center.z) - Math.hypot(b.x - center.x, b.z - center.z));
  return preferred.find((point) => navigation.isValidSpawn(new THREE.Vector3(point.x, point.y, point.z), world)) || preferred[0];
}

export function createJerusalemScene({
  canvas,
  container,
  joystickElement,
  knobElement,
  hotspotElement,
  onLoading,
  onReady,
  onError,
  onTouchMode,
  onDebugState
}) {
  let disposed = false;
  let frameId = 0;
  let model = null;
  let collisionWorld = null;
  let ready = false;
  let debugVisible = false;
  const startedAt = performance.now();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fa3ad);
  scene.fog = new THREE.FogExp2(0x9ca9aa, 0.0065);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 350);
  const desktopInput = new DesktopInput(window);
  const touchMode = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const touchInput = new TouchInput({ viewElement: canvas, joystickElement, knobElement });
  const inputController = new CombinedInput(desktopInput, touchInput, touchMode);
  const navigation = new FirstPersonNavigation(camera, canvas, inputController, scene);
  const clock = new THREE.Clock();
  const hotspotWorld = new THREE.Vector3();

  onTouchMode(touchMode);
  scene.add(new THREE.HemisphereLight(0xcfe0eb, 0x8b755d, 2));
  const sunlight = new THREE.DirectionalLight(0xfff3db, 2.4);
  sunlight.position.set(-30, 55, 25);
  scene.add(sunlight);

  const resize = () => {
    inputController.handleViewportChange();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    if (import.meta.env.DEV) console.info('[Jerusalem3D] container', { width, height });
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getRenderPixelRatio(touchMode));
    renderer.setSize(width, height, false);
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);

  const updateHotspot = () => {
    if (!ready || !hotspotElement) return;
    const point = hotspotWorld.clone().project(camera);
    const visible = point.z > -1 && point.z < 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
    hotspotElement.style.left = `${(point.x * 0.5 + 0.5) * container.clientWidth}px`;
    hotspotElement.style.top = `${(-point.y * 0.5 + 0.5) * container.clientHeight}px`;
    hotspotElement.classList.toggle('jerusalem3d__hotspot--offscreen', !visible);
  };

  const animate = () => {
    if (disposed) return;
    frameId = requestAnimationFrame(animate);
    navigation.update(Math.min(clock.getDelta(), 0.05));
    updateHotspot();
    if (debugVisible) onDebugState(navigation.getDebugState());
    renderer.render(scene, camera);
  };
  if (import.meta.env.DEV) console.info('[Jerusalem3D] animation started');
  animate();

  const manager = new THREE.LoadingManager();
  manager.onStart = () => !disposed && onLoading(0, 'Opening the 3D capture');
  manager.onProgress = (_url, loaded, total) => !disposed && onLoading((loaded / total) * 100, `Loading resources ${loaded} of ${total}`);
  manager.onError = (url) => {
    if (!disposed) onError(`A model resource could not be loaded: ${url}`);
    console.error(`[Jerusalem] Missing or unreadable resource: ${url}`);
  };

  if (import.meta.env.DEV) console.info('[Jerusalem3D] model load started', JERUSALEM_MODEL_URL);
  new GLTFLoader(manager).load(
    JERUSALEM_MODEL_URL,
    async (gltf) => {
      if (disposed) {
        disposeVisualModel(gltf.scene);
        return;
      }
      model = gltf.scene;
      if (import.meta.env.DEV) console.info('[Jerusalem3D] model loaded', JERUSALEM_MODEL_URL);
      scene.add(model);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const stats = inspectModel(model, renderer, onError);
      onLoading(96, 'Building walkable collision geometry');
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (disposed) return;
      collisionWorld = new CollisionWorld(model);
      scene.add(collisionWorld.mesh);
      const surface = findWalkableStart(collisionWorld, bounds, navigation);
      const spawnFeet = new THREE.Vector3(surface.x, surface.y, surface.z);
      navigation.configure({ spawnFeet, collisionWorld });
      hotspotWorld.set(spawnFeet.x - 3.2, surface.y + 2.1, spawnFeet.z - 8);
      const diagnostics = {
        source: JERUSALEM_MODEL_URL,
        format: 'glTF 2.0 + external BIN + external JPEG textures',
        bounds: { min: bounds.min.toArray(), max: bounds.max.toArray(), size: size.toArray() },
        detectedGroundY: surface.y,
        eyeHeight: EYE_HEIGHT,
        spawnFeet: spawnFeet.toArray(),
        collision: {
          implementation: 'three-mesh-bvh static environment + kinematic capsule',
          triangles: collisionWorld.triangles,
          buildMilliseconds: Number(collisionWorld.buildMilliseconds.toFixed(1)),
          playerHeight: PLAYER_HEIGHT,
          playerRadius: PLAYER_RADIUS,
          stepHeight: STEP_HEIGHT
        },
        ...stats,
        initialLoadSeconds: Number(((performance.now() - startedAt) / 1000).toFixed(2))
      };
      window.__JERUSALEM_DIAGNOSTICS__ = diagnostics;
      window.__JERUSALEM_COLLISION__ = { navigation, collisionWorld };
      console.info('[Jerusalem] Scan diagnostics', diagnostics);
      ready = true;
      // Pointer lock must be requested directly from a desktop user gesture.
      // Touch navigation can safely become active as soon as the model is ready.
      if (touchMode) navigation.enter();
      onLoading(100, `Ready · ${stats.triangles.toLocaleString()} triangles`);
      onReady(diagnostics);
    },
    (event) => {
      if (disposed) return;
      if (event.lengthComputable) {
        const percent = (event.loaded / event.total) * 100;
        onLoading(percent, `Downloading model ${Math.round(percent)}%`);
      } else {
        onLoading(null, `Streaming the capture · ${(event.loaded / 1024 / 1024).toFixed(1)} MB`);
      }
    },
    (error) => {
      if (disposed) return;
      console.error('[Jerusalem] GLTF loading failed', error);
      onError('The Jerusalem scan could not be loaded. Check the model resources and try again.');
    }
  );

  return {
    reset: () => navigation.reset(),
    pauseInput: () => navigation.exit(),
    resumeInput: () => ready && navigation.enter(),
    toggleDebug: () => {
      if (!import.meta.env.DEV || !collisionWorld) return false;
      debugVisible = !debugVisible;
      navigation.setDebugVisible(debugVisible);
      collisionWorld.setDebugVisible(debugVisible);
      if (debugVisible) onDebugState(navigation.getDebugState());
      return debugVisible;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      navigation.dispose();
      touchInput.dispose();
      desktopInput.dispose();
      collisionWorld?.dispose();
      disposeVisualModel(model);
      renderer.renderLists.dispose();
      renderer.dispose();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      if (window.__JERUSALEM_DIAGNOSTICS__) delete window.__JERUSALEM_DIAGNOSTICS__;
      if (window.__JERUSALEM_COLLISION__) delete window.__JERUSALEM_COLLISION__;
      model = null;
      collisionWorld = null;
      scene.clear();
    }
  };
}
