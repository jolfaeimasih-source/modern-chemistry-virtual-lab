'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ROOM = { width: 16, depth: 12, halfW: 8, halfD: 6 };
const STATION_BY_OBJECT = {
  'central-bench': 'bench',
  'reagent-rack': 'shelf',
  'fume-hood': 'hood',
  'analytical-instrument': 'instruments',
  'project-desk': 'class',
  'real-lab-bench': 'bench',
  'real-fume-hood': 'hood',
  'real-analytical-station': 'instruments',
};

function material(color, roughness = 0.55, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(scene, name, size, position, mat, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  scene.add(mesh);
  return mesh;
}

function addLabel(scene, text, position, color = '#d9f3ee') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(7, 24, 34, .88)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#6ca9a2';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = color;
  ctx.font = 'bold 42px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.position.set(...position);
  sprite.scale.set(1.7, 0.42, 1);
  scene.add(sprite);
  return sprite;
}

function makeBeaker(scene, position, color = 0x9bd5df) {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xe7fbff, roughness: 0.08, metalness: 0, transmission: 0.88,
    transparent: true, opacity: 0.38, thickness: 0.12, ior: 1.32,
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.48, 36, 1, true), glass);
  wall.position.y = 0.24;
  group.add(wall);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 36), glass);
  base.position.y = 0.025;
  group.add(base);
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.12, 32),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, transmission: 0.25, transparent: true, opacity: 0.82 })
  );
  liquid.position.y = 0.13;
  group.add(liquid);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 40), glass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.48;
  group.add(rim);
  for (let i = 0; i < 5; i += 1) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.006, 0.006), material(0x9ec5ca, 0.4));
    tick.position.set(-0.15, 0.12 + i * 0.065, 0.04);
    group.add(tick);
  }
  group.position.set(...position);
  group.userData = { pickable: true, label: 'بشر حاوی محلول', station: 'bench' };
  scene.add(group);
  return group;
}

function makeReagentBottle(scene, position, liquidColor = 0x75b9d8) {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe8f7fb, roughness: 0.12, transmission: 0.72, transparent: true, opacity: 0.5 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.43, 32), glass);
  body.position.y = 0.24;
  group.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.16, 24), glass);
  neck.position.y = 0.535;
  group.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 24), material(0x263e49, 0.36, 0.1));
  cap.position.y = 0.66;
  group.add(cap);
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 28), new THREE.MeshPhysicalMaterial({ color: liquidColor, roughness: 0.18, transparent: true, opacity: 0.78 }));
  fluid.position.y = 0.14;
  group.add(fluid);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.13), new THREE.MeshStandardMaterial({ color: 0xf2f1e7, roughness: 0.9 }));
  label.position.set(0, 0.27, 0.143);
  group.add(label);
  group.position.set(...position);
  group.userData = { pickable: true, label: 'بطری معرف', station: 'shelf' };
  scene.add(group);
  return group;
}

function buildLaboratory(scene) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.width, ROOM.depth),
    new THREE.MeshStandardMaterial({ color: 0x87979a, roughness: 0.34, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  scene.add(floor);

  const grout = material(0x52676c, 0.8);
  for (let x = -7.5; x <= 7.5; x += 1) {
    box(scene, 'floor-joint', [0.012, 0.003, 12], [x, 0.004, 0], grout, false, false);
  }
  for (let z = -5.5; z <= 5.5; z += 1) {
    box(scene, 'floor-joint', [16, 0.003, 0.012], [0, 0.004, z], grout, false, false);
  }

  const wall = material(0xd5dedb, 0.82);
  const lowerWall = material(0x8eaaa8, 0.68);
  box(scene, 'back-wall', [16, 5.2, 0.18], [0, 2.6, -6], wall, false);
  box(scene, 'left-wall', [0.18, 5.2, 12], [-8, 2.6, 0], wall, false);
  box(scene, 'right-wall', [0.18, 5.2, 12], [8, 2.6, 0], wall, false);
  box(scene, 'back-wall-panel', [15.8, 1.05, 0.035], [0, 0.55, -5.89], lowerWall, false);
  box(scene, 'ceiling', [16, 0.18, 12], [0, 5.25, 0], material(0xe4e9e5, 0.88), false);

  const frame = material(0x42565b, 0.32, 0.5);
  const windowGlass = new THREE.MeshPhysicalMaterial({ color: 0x9bc7ce, roughness: 0.08, metalness: 0.05, transmission: 0.55, transparent: true, opacity: 0.42 });
  for (let i = 0; i < 3; i += 1) {
    const z = -3.8 + i * 3.2;
    box(scene, 'window-frame', [0.12, 1.8, 2.55], [-7.88, 3.35, z], frame);
    box(scene, 'window-glass', [0.04, 1.58, 2.3], [-7.80, 3.35, z], windowGlass, false);
    box(scene, 'window-mullion', [0.08, 1.62, 0.045], [-7.76, 3.35, z], frame, false);
  }

  const cabinet = material(0xc5d0ca, 0.42);
  const darkCabinet = material(0x536b70, 0.38, 0.18);
  const steel = material(0x9aa9aa, 0.28, 0.72);
  const worktop = new THREE.MeshStandardMaterial({ color: 0x34484b, roughness: 0.24, metalness: 0.16 });
  const benchPositions = [-3.6, 3.5];
  for (const x of benchPositions) {
    box(scene, 'bench-cabinet', [4.6, 0.78, 0.78], [x, 0.43, -3.75], cabinet);
    for (let n = 0; n < 4; n += 1) {
      box(scene, 'cabinet-door', [1.02, 0.66, 0.035], [x - 1.72 + n * 1.14, 0.44, -3.34], darkCabinet);
      box(scene, 'cabinet-handle', [0.26, 0.035, 0.045], [x - 1.72 + n * 1.14, 0.48, -3.29], steel, false);
    }
    box(scene, 'bench-top', [4.9, 0.12, 1.05], [x, 0.91, -3.65], worktop);
    box(scene, 'backsplash', [4.9, 0.45, 0.08], [x, 1.18, -4.13], cabinet);
  }

  // Central island workstation and realistic under-bench storage.
  box(scene, 'central-bench', [4.8, 0.14, 1.5], [0, 0.98, 0.0], worktop);
  for (const x of [-2.15, 2.15]) {
    for (const z of [-0.58, 0.58]) box(scene, 'island-leg', [0.13, 0.92, 0.13], [x, 0.48, z], steel);
  }
  box(scene, 'central-bench-front', [4.3, 0.55, 0.08], [0, 0.53, 0.72], cabinet);
  for (let i = 0; i < 4; i += 1) {
    box(scene, 'drawer-front', [0.96, 0.22, 0.04], [-1.62 + i * 1.08, 0.63, 0.78], darkCabinet);
    box(scene, 'drawer-handle', [0.28, 0.025, 0.04], [-1.62 + i * 1.08, 0.63, 0.81], steel, false);
  }

  // Fume hood enclosure.
  const hood = material(0x8da7a7, 0.3, 0.12);
  box(scene, 'fume-hood', [2.8, 2.25, 1.05], [-3.55, 2.05, -4.55], hood);
  box(scene, 'hood-interior', [2.48, 1.45, 0.045], [-3.55, 2.02, -3.99], material(0x243b40, 0.52));
  box(scene, 'hood-sash', [2.55, 0.08, 0.07], [-3.55, 2.66, -3.91], steel);
  box(scene, 'hood-work-surface', [2.55, 0.08, 0.62], [-3.55, 1.05, -4.05], material(0x526b6b, 0.25, 0.22));
  box(scene, 'hood-light', [1.9, 0.045, 0.08], [-3.55, 2.72, -4.0], material(0xdaf4e5, 0.2));
  addLabel(scene, 'FUME HOOD · LOCAL EXHAUST', [-3.55, 3.28, -3.92], '#f3fbf7');

  // Reagent shelving.
  const shelfMetal = material(0x52696e, 0.32, 0.58);
  for (const y of [1.25, 2.05, 2.85]) {
    box(scene, 'reagent-rack', [2.65, 0.065, 0.52], [3.65, y, -4.45], shelfMetal);
  }
  for (const x of [2.42, 4.88]) box(scene, 'rack-upright', [0.07, 2.45, 0.07], [x, 2.0, -4.45], shelfMetal);

  const bottleColors = [0x6bb8d7, 0x9cbd74, 0xd5b66d, 0x9a8acb, 0x79a9a0, 0xb7d2dc];
  for (let i = 0; i < 12; i += 1) {
    const level = Math.floor(i / 4);
    const col = i % 4;
    const bottle = makeReagentBottle(scene, [2.62 + col * 0.34, 1.31 + level * 0.8, -4.45], bottleColors[i % bottleColors.length]);
    bottle.scale.setScalar(0.72);
    bottle.userData.pickable = true;
  }
  addLabel(scene, 'REAGENTS · STORAGE', [3.65, 3.35, -4.08], '#f4faf6');

  // Analytical instruments on the right-side bench.
  const instrument = material(0x26383e, 0.3, 0.25);
  box(scene, 'analytical-instrument', [1.15, 0.85, 0.78], [3.65, 1.48, -3.55], instrument);
  box(scene, 'instrument-screen', [0.72, 0.42, 0.035], [3.65, 1.68, -3.13], material(0x102e35, 0.18, 0.12));
  box(scene, 'instrument-display', [0.61, 0.3, 0.012], [3.65, 1.69, -3.105], new THREE.MeshBasicMaterial({ color: 0x69d8c6 }));
  for (let i = 0; i < 3; i += 1) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 24), steel);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(3.35 + i * 0.3, 1.18, -3.13);
    scene.add(dial);
  }
  addLabel(scene, 'ANALYTICAL INSTRUMENTS', [3.65, 2.15, -3.08], '#e8f7f1');

  // Sink and tap.
  box(scene, 'sink-counter', [1.45, 0.12, 0.82], [6.45, 0.95, -3.7], worktop);
  box(scene, 'sink-basin', [0.78, 0.08, 0.5], [6.45, 0.88, -3.68], material(0x34494d, 0.22, 0.4));
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 10, 28, Math.PI), steel);
  tap.rotation.z = Math.PI;
  tap.position.set(6.45, 1.35, -4.0);
  scene.add(tap);

  // Overhead LED panels.
  const lightPanel = new THREE.MeshStandardMaterial({ color: 0xf0f6e8, emissive: 0xc8eadb, emissiveIntensity: 1.1, roughness: 0.22 });
  for (const x of [-4.7, 0, 4.7]) {
    box(scene, 'ceiling-light-panel', [2.1, 0.055, 0.72], [x, 5.12, -0.5], lightPanel, false);
    const light = new THREE.PointLight(0xd8f2e7, 95, 8, 2);
    light.position.set(x, 4.9, -0.5);
    scene.add(light);
  }

  // Workbench glassware and supported pick-up objects.
  makeBeaker(scene, [-1.35, 1.06, -0.05], 0x70b9d4);
  makeBeaker(scene, [-0.68, 1.06, -0.05], 0x9cc77d);
  makeBeaker(scene, [0.12, 1.06, -0.05], 0xd6b76b);
  makeReagentBottle(scene, [1.0, 1.06, -0.05], 0x8caddb);
  makeReagentBottle(scene, [1.65, 1.06, -0.05], 0x87bf9b);

  // Pipette stand and glass pipettes.
  const stand = material(0x52656a, 0.35, 0.45);
  box(scene, 'pipette-stand', [0.72, 0.08, 0.25], [-2.0, 1.07, -0.15], stand);
  for (let i = 0; i < 4; i += 1) {
    const pipette = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, 0.62, 10), new THREE.MeshPhysicalMaterial({ color: 0xdaf3f4, roughness: 0.08, transmission: 0.8, transparent: true, opacity: 0.6 }));
    pipette.position.set(-2.24 + i * 0.16, 1.4, -0.15);
    pipette.rotation.z = (i - 1.5) * 0.08;
    scene.add(pipette);
  }

  // Secondary project desk.
  box(scene, 'project-desk', [2.2, 0.1, 0.9], [6.1, 0.96, 1.8], worktop);
  box(scene, 'project-monitor', [0.95, 0.66, 0.08], [6.1, 1.48, 1.45], instrument);
  box(scene, 'project-screen', [0.82, 0.52, 0.018], [6.1, 1.49, 1.39], material(0x1d5158, 0.2));
  addLabel(scene, 'RESEARCH WORKSPACE', [6.1, 2.0, 1.35], '#e6f8f2');

  // Soft floor markings and a visible central aisle.
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 7.5), new THREE.MeshStandardMaterial({ color: 0xaebcba, roughness: 0.7 }));
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.008, 3.5);
  scene.add(aisle);

  const interactables = [];
  scene.traverse((object) => {
    if (object.userData?.pickable || STATION_BY_OBJECT[object.name]) interactables.push(object);
  });
  return interactables;
}


const ADAPTIVE_ASSET_BASE = 'https://vinish-models.pages.dev/science-lab/';

function adaptiveAssetFor(label) {
  const value = String(label).toLocaleLowerCase('fa');
  if (value.includes('میکروسکوپ') || value.includes('microscope')) return { file: 'microscope.glb', height: 0.42 };
  if (value.includes('سانتریفیوژ') || value.includes('centrifuge')) return { file: 'centrifuge.glb', height: 0.68 };
  if (value.includes('ترازو') || value.includes('balance')) return { file: 'analytical-balance.glb', height: 0.34 };
  if (value.includes('هات') || value.includes('همزن') || value.includes('hot plate')) return { file: 'hot-plate-stirrer.glb', height: 0.34 };
  if (value.includes('بورت') || value.includes('پیپت') || value.includes('پایه') || value.includes('retort')) return { file: 'retort-stand.glb', height: 0.82 };
  if (value.includes('رک') || value.includes('لوله آزمایش') || value.includes('test tube')) return { file: 'test-tube-rack.glb', height: 0.2 };
  return null;
}

function addAdaptiveModelLabel(parent, label) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgba(7, 24, 34, .9)';
  context.fillRect(0, 0, 512, 112);
  context.fillStyle = '#e5f5ef';
  context.font = 'bold 34px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(label).slice(0, 24), 256, 56);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  tag.position.set(0, 0.9, 0);
  tag.scale.set(1.05, 0.23, 1);
  parent.add(tag);
  return tag;
}


function buildAdaptiveEquipmentGroup(environment) {
  const group = new THREE.Group();
  group.name = 'adaptive-environment-equipment';
  const frame = new THREE.MeshStandardMaterial({ color: 0x526a70, roughness: 0.34, metalness: 0.35 });
  const body = new THREE.MeshStandardMaterial({ color: 0xd4dedb, roughness: 0.42, metalness: 0.12 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xb9e3e8, roughness: 0.12, transmission: 0.62, transparent: true, opacity: 0.58 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x173f48, emissive: 0x1c7774, emissiveIntensity: 0.55, roughness: 0.2 });
  const items = (environment?.equipment || []).slice(0, 5);
  items.forEach((label, index) => {
    const item = new THREE.Group();
    item.userData = { pickable: true, label, station: environment.stationKey || 'bench' };
    const lower = String(label).toLocaleLowerCase('fa');
    const addBox = (size, position, mat = body) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
      mesh.position.set(...position);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      item.add(mesh);
    };
    if (lower.includes('میکروسکوپ') || lower.includes('microscope')) {
      addBox([0.48, 0.08, 0.34], [0, 0.05, 0], frame);
      addBox([0.09, 0.48, 0.1], [0.12, 0.29, -0.05], frame);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.3, 20), frame);
      tube.position.set(0.12, 0.57, -0.05); tube.rotation.z = -0.35; item.add(tube);
      addBox([0.3, 0.035, 0.22], [0.03, 0.2, 0.02], body);
    } else if (lower.includes('سانتریفیوژ') || lower.includes('centrifuge')) {
      addBox([0.52, 0.3, 0.42], [0, 0.16, 0], body);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 32), frame);
      lid.position.y = 0.34; item.add(lid);
    } else if (lower.includes('ترازو') || lower.includes('balance')) {
      addBox([0.42, 0.22, 0.32], [0, 0.11, 0], body);
      addBox([0.27, 0.035, 0.22], [0, 0.25, 0], frame);
      addBox([0.16, 0.07, 0.025], [0, 0.16, 0.17], screen);
    } else if (lower.includes('اسپکترو') || lower.includes('آنالایزر') || lower.includes('دستگاه') || lower.includes('hplc') || lower.includes('کروماتوگراف')) {
      addBox([0.55, 0.42, 0.38], [0, 0.21, 0], body);
      addBox([0.28, 0.18, 0.025], [0, 0.3, 0.2], screen);
      addBox([0.13, 0.035, 0.025], [0, 0.1, 0.205], frame);
    } else if (lower.includes('بورت') || lower.includes('پیپت') || lower.includes('پایه')) {
      addBox([0.42, 0.06, 0.28], [0, 0.03, 0], frame);
      addBox([0.045, 0.58, 0.045], [0, 0.34, 0], frame);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 16), glass);
      tube.position.set(0.12, 0.34, 0); item.add(tube);
    } else if (lower.includes('بشر') || lower.includes('ارلن') || lower.includes('ظروف') || lower.includes('شیشه')) {
      const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.34, 24, 1, true), glass);
      vessel.position.y = 0.19; item.add(vessel);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.025, 24), glass);
      base.position.y = 0.025; item.add(base);
    } else {
      addBox([0.48, 0.28, 0.36], [0, 0.14, 0], body);
      addBox([0.22, 0.11, 0.025], [0, 0.22, 0.19], screen);
      addBox([0.12, 0.035, 0.025], [0, 0.06, 0.19], frame);
    }
    item.position.set(-1.75 + index * 0.86, 1.06, 0.12);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 112;
    const context = canvas.getContext('2d');
    context.fillStyle = 'rgba(7, 24, 34, .9)'; context.fillRect(0, 0, 512, 112);
    context.fillStyle = '#e5f5ef'; context.font = 'bold 34px Arial';
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText(String(label).slice(0, 24), 256, 56);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    tag.position.set(0, 0.82, 0); tag.scale.set(0.9, 0.2, 1); item.add(tag);
    group.add(item);
  });
  return group;
}

export default function Lab3DScene({ onSelectStation, onEquipmentInteract, environment = null }) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const interactablesRef = useRef(null);
  const adaptiveGroupRef = useRef(null);
  const callbackRef = useRef(onSelectStation);
  const equipmentCallbackRef = useRef(onEquipmentInteract);
  const [locked, setLocked] = useState(false);
  const [mobileActive, setMobileActive] = useState(false);
  const [touchDevice, setTouchDevice] = useState(false);
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const mobileActiveRef = useRef(false);
  const interactRef = useRef(null);
  const [message, setMessage] = useState('برای ورود به آزمایشگاه، دکمه شروع را بزنید.');
  const [heldLabel, setHeldLabel] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { callbackRef.current = onSelectStation; }, [onSelectStation]);
  useEffect(() => { equipmentCallbackRef.current = onEquipmentInteract; }, [onEquipmentInteract]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let renderer;
    let controls;
    let resizeObserver;
    let frameTime = 0;
    let disposed = false;
    const keys = new Set();
    const touchMove = touchMoveRef.current;
    const look = { id: null, x: 0, y: 0 };
    setTouchDevice(('ontouchstart' in window) || navigator.maxTouchPoints > 0);
    const heldItems = { current: null };
    const previousMaterials = new Map();
    const raycaster = new THREE.Raycaster();
    const center = new THREE.Vector2(0, 0);
    const forward = new THREE.Vector3();
    const desiredPosition = new THREE.Vector3();
    const collisionBoxes = [
      new THREE.Box3(new THREE.Vector3(-2.5, 0, -0.95), new THREE.Vector3(2.5, 1.8, 0.85)),
      new THREE.Box3(new THREE.Vector3(-6.1, 0, -4.45), new THREE.Vector3(-1.0, 1.6, -3.1)),
      new THREE.Box3(new THREE.Vector3(1.0, 0, -4.45), new THREE.Vector3(6.0, 2.0, -3.0)),
      new THREE.Box3(new THREE.Vector3(5.2, 0, 1.1), new THREE.Vector3(7.2, 1.8, 2.5)),
    ];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc5d5d2);
    scene.fog = new THREE.Fog(0xc5d5d2, 13, 27);
    const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 60);
    camera.position.set(0, 1.68, 5.15);

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const environmentScene = new RoomEnvironment();
      const environmentTexture = pmremGenerator.fromScene(environmentScene, 0.04).texture;
      scene.environment = environmentTexture;
      environmentScene.dispose?.();
      pmremGenerator.dispose();
      mount.appendChild(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xe9f5f0, 0x53666a, 1.75));
      const keyLight = new THREE.DirectionalLight(0xfff3df, 2.1);
      keyLight.position.set(-4, 8, 5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 9;
      keyLight.shadow.camera.bottom = -9;
      scene.add(keyLight);

      const interactables = buildLaboratory(scene);
      sceneRef.current = scene;
      interactablesRef.current = interactables;
      // Pinned CC0 fume-hood GLB; procedural geometry remains as a fallback.
      const hoodLoader = new GLTFLoader();
      // Real, metre-scaled laboratory assets. The procedural geometry remains as a
      // resilient fallback if a third-party asset host is unavailable.
      hoodLoader.setCrossOrigin('anonymous');
      const hideProcedural = (names) => scene.traverse((part) => {
        if (names.includes(part.name)) part.visible = false;
      });
      const addRealAsset = (url, name, position, targetHeight, metadata = {}) => {
        hoodLoader.load(
          url,
          (gltf) => {
            if (disposed) return;
            const model = gltf.scene;
            const rawBounds = new THREE.Box3().setFromObject(model);
            const rawSize = rawBounds.getSize(new THREE.Vector3());
            if (!rawSize.y) return;
            const scale = targetHeight / rawSize.y;
            model.scale.setScalar(scale);
            const scaledBounds = new THREE.Box3().setFromObject(model);
            const center = scaledBounds.getCenter(new THREE.Vector3());
            model.position.set(
              position[0] - center.x,
              position[1] - scaledBounds.min.y,
              position[2] - center.z
            );
            model.name = name;
            model.userData = {
              pickable: metadata.pickable !== false,
              label: metadata.label || 'تجهیز واقعی آزمایشگاه',
              station: metadata.station || null,
            };
            model.traverse((part) => {
              if (part.isMesh) {
                part.castShadow = true;
                part.receiveShadow = true;
                if (part.material) {
                  const materials = Array.isArray(part.material) ? part.material : [part.material];
                  materials.forEach((entry) => {
                    if ('envMapIntensity' in entry) entry.envMapIntensity = 1.15;
                  });
                }
              }
            });
            scene.add(model);
            interactables.push(model);
            if (name === 'real-lab-bench') {
              hideProcedural(['bench-cabinet', 'cabinet-door', 'cabinet-handle', 'bench-top', 'backsplash']);
            }
            if (name === 'real-centrifuge') {
              hideProcedural(['analytical-instrument', 'instrument-screen', 'instrument-display']);
            }
          },
          undefined,
          (loadError) => console.warn('Real laboratory asset unavailable; procedural fallback retained:', name, loadError)
        );
      };

      // Vinish.Dev science-lab models: CC BY 4.0; attribution is recorded in
      // ASSET_CREDITS.md. Models are metre-scaled and face +Z.
      const vinish = 'https://vinish-models.pages.dev/science-lab/';
      addRealAsset(vinish + 'lab-bench.glb', 'real-lab-bench', [-5.05, 0, -4.55], 1.88, {
        pickable: false, label: 'میز استاندارد آزمایشگاهی', station: 'bench',
      });
      addRealAsset(vinish + 'lab-bench.glb', 'real-lab-bench', [4.65, 0, -4.55], 1.88, {
        pickable: false, label: 'میز استاندارد آزمایشگاهی', station: 'bench',
      });
      addRealAsset(vinish + 'microscope.glb', 'real-microscope', [-5.55, 0.94, -4.0], 0.39, {
        label: 'میکروسکوپ نوری',
      });
      addRealAsset(vinish + 'centrifuge.glb', 'real-centrifuge', [4.35, 0.94, -4.0], 0.69, {
        label: 'سانتریفیوژ رومیزی',
      });
      addRealAsset(vinish + 'hot-plate-stirrer.glb', 'real-hotplate', [-0.65, 1.06, -0.22], 0.32, {
        label: 'هات‌پلیت و همزن مغناطیسی',
      });
      addRealAsset(vinish + 'analytical-balance.glb', 'real-analytical-balance', [0.75, 1.06, -0.22], 0.33, {
        label: 'ترازوی تحلیلی',
      });
      addRealAsset(vinish + 'retort-stand.glb', 'real-retort-stand', [1.75, 1.06, -0.22], 0.8, {
        label: 'پایه و بورت آزمایشگاهی',
      });
      addRealAsset(vinish + 'test-tube-rack.glb', 'real-test-tube-rack', [-1.75, 1.06, -0.22], 0.17, {
        label: 'رک لوله آزمایش',
      });
      addRealAsset(vinish + 'eyewash-station.glb', 'real-eyewash-station', [7.05, 0, -0.9], 2.26, {
        label: 'دوش و چشم‌شوی ایمنی', pickable: false,
      });

      hoodLoader.load(
        'https://tevy.dev/models/fume-hood/v1/lod0.glb',
        (gltf) => {
          if (disposed) return;
          const hoodModel = gltf.scene;
          const bounds = new THREE.Box3().setFromObject(hoodModel);
          const dimensions = bounds.getSize(new THREE.Vector3());
          if (dimensions.y > 0) hoodModel.scale.setScalar(2.42 / dimensions.y);
          hoodModel.position.set(-3.55, 0.015, -4.55);
          hoodModel.name = 'fume-hood';
          hoodModel.traverse((part) => {
            if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; }
          });
          scene.traverse((part) => {
            if (['fume-hood', 'hood-interior', 'hood-sash', 'hood-work-surface', 'hood-light'].includes(part.name) && part !== hoodModel) part.visible = false;
          });
          scene.add(hoodModel);
          interactables.push(hoodModel);
        },
        undefined,
        (loadError) => console.warn('CC0 fume hood GLB could not be loaded; using procedural fallback.', loadError)
      );
      controls = new PointerLockControls(camera, renderer.domElement);
      controls.pointerSpeed = 0.8;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI - 0.25;
      controls.addEventListener('lock', () => { setLocked(true); mobileActiveRef.current = false; setMobileActive(false); setMessage('حرکت: W A S D · نگاه: موس · تعامل: E · خروج: Esc'); });
      controls.addEventListener('unlock', () => setLocked(false));

      const selectTarget = () => {
        raycaster.setFromCamera(center, camera);
        const hits = raycaster.intersectObjects(interactables, true);
        let hit = hits.find((entry) => {
          let node = entry.object;
          while (node && node !== scene) {
            if (node.userData?.pickable || STATION_BY_OBJECT[node.name]) return true;
            node = node.parent;
          }
          return false;
        });
        if (!hit) {
          setTargetLabel('');
          return null;
        }
        let node = hit.object;
        while (node.parent && node.parent !== scene && !node.userData?.pickable && !STATION_BY_OBJECT[node.name]) node = node.parent;
        const root = node.userData?.pickable ? node : node;
        setTargetLabel(root.userData?.label || (STATION_BY_OBJECT[root.name] ? 'ایستگاه ' + root.name : 'تجهیزات آزمایشگاه'));
        return root;
      };

      const interact = () => {
        if (heldItems.current) {
          const item = heldItems.current;
          camera.remove(item);
          scene.add(item);
          camera.getWorldDirection(forward);
          item.position.copy(camera.position).addScaledVector(forward, 1.15);
          item.position.y = 1.02;
          item.rotation.set(0, camera.rotation.y, 0);
          heldItems.current = null;
          setHeldLabel('');
          setMessage('وسیله روی سطح کار قرار گرفت.');
          return;
        }
        const target = selectTarget();
        if (!target) {
          setMessage('به یک وسیله یا ایستگاه نزدیک شوید و مرکز نشانه را روی آن قرار دهید.');
          return;
        }
        if (target.userData?.pickable) {
          const equipmentLabel = String(target.userData.label || '');
          const handledByExperiment = equipmentCallbackRef.current?.({ label: equipmentLabel, station: target.userData.station || null }) === true;
          if (handledByExperiment) {
            setMessage('تعامل با ' + equipmentLabel + ' به موتور محاسباتی آزمایش ارسال شد.');
            return;
          }
          scene.remove(target);
          camera.add(target);
          target.position.set(0.28, -0.22, -0.68);
          target.rotation.set(0.05, 0.1, 0);
          heldItems.current = target;
          setHeldLabel(target.userData.label || 'وسیله آزمایشگاهی');
          setMessage('وسیله برداشته شد. برای قراردادن دوباره E را بزنید.');
          return;
        }
        const station = STATION_BY_OBJECT[target.name];
        if (station) {
          callbackRef.current?.(station);
          setMessage('ایستگاه انتخاب شد. برای بازکردن ابزارهای آن از پنل کناری استفاده کنید.');
        }
      };

      interactRef.current = interact;
      const onKeyDown = (event) => {
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
          keys.add(event.code);
          event.preventDefault();
        }
        if (event.code === 'KeyE' && !event.repeat && controls.isLocked) interact();
      };
      const onKeyUp = (event) => keys.delete(event.code);
      const onCanvasClick = () => {
        if (controls.isLocked) interact();
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      renderer.domElement.addEventListener('click', onCanvasClick);
      const lookStart = (event) => {
        if (!mobileActiveRef.current || event.pointerType !== 'touch') return;
        look.id = event.pointerId; look.x = event.clientX; look.y = event.clientY;
      };
      const lookMove = (event) => {
        if (!mobileActiveRef.current || look.id !== event.pointerId) return;
        const dx = event.clientX - look.x; const dy = event.clientY - look.y;
        look.x = event.clientX; look.y = event.clientY;
        camera.rotation.order = 'YXZ';
        camera.rotation.y -= dx * 0.004;
        camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * 0.004, -1.2, 1.2);
      };
      const lookEnd = (event) => { if (look.id === event.pointerId) look.id = null; };
      renderer.domElement.addEventListener('pointerdown', lookStart);
      renderer.domElement.addEventListener('pointermove', lookMove);
      renderer.domElement.addEventListener('pointerup', lookEnd);
      renderer.domElement.addEventListener('pointercancel', lookEnd);

      const update = (time) => {
        if (disposed) return;
        const delta = Math.min((time - frameTime) / 1000 || 0, 0.04);
        frameTime = time;
        if (controls.isLocked || mobileActiveRef.current) {
          const speed = (keys.has('ShiftLeft') ? 3.4 : 2.25) * delta;
          const before = camera.position.clone();
          const forwardMove = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) + touchMove.y;
          const sideMove = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + touchMove.x;
          if (forwardMove) controls.moveForward(forwardMove * speed);
          if (sideMove) controls.moveRight(sideMove * speed);
          camera.position.x = THREE.MathUtils.clamp(camera.position.x, -7.35, 7.35);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z, -5.35, 5.35);
          camera.position.y = 1.68;
          desiredPosition.copy(camera.position);
          for (const obstacle of collisionBoxes) {
            const playerBox = new THREE.Box3(
              new THREE.Vector3(desiredPosition.x - 0.28, 0, desiredPosition.z - 0.28),
              new THREE.Vector3(desiredPosition.x + 0.28, 1.8, desiredPosition.z + 0.28)
            );
            if (playerBox.intersectsBox(obstacle)) {
              camera.position.x = before.x;
              camera.position.z = before.z;
              break;
            }
          }
          const target = selectTarget();
          for (const [object, original] of previousMaterials.entries()) {
            if (object.material?.emissive) object.material.emissive.copy(original.emissive);
          }
          previousMaterials.clear();
          if (target?.material?.emissive) {
            previousMaterials.set(target, { emissive: target.material.emissive.clone() });
            target.material.emissive.set(0x164f47);
          }
        }
        renderer.render(scene, camera);
      };
      renderer.setAnimationLoop(update);

      const resize = () => {
        if (!mount || !renderer) return;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);
      resize();
      setError('');

      return () => {
        disposed = true;
        sceneRef.current = null;
        interactablesRef.current = null;
        adaptiveGroupRef.current = null;
        renderer?.setAnimationLoop(null);
        controls?.unlock();
        resizeObserver?.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        renderer?.domElement.removeEventListener('click', onCanvasClick);
        renderer?.domElement.removeEventListener('pointerdown', lookStart);
        renderer?.domElement.removeEventListener('pointermove', lookMove);
        renderer?.domElement.removeEventListener('pointerup', lookEnd);
        renderer?.domElement.removeEventListener('pointercancel', lookEnd);
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((entry) => entry.dispose?.());
          else object.material?.dispose?.();
          if (object.material?.map) object.material.map.dispose?.();
        });
        scene.environment?.dispose?.();
        renderer?.dispose();
        if (renderer?.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    } catch (cause) {
      console.error('Immersive laboratory initialization failed:', cause);
      setError('مرورگر نتوانست محیط سه‌بعدی را اجرا کند. شتاب‌دهی سخت‌افزاری WebGL را بررسی کنید.');
      return () => {
        disposed = true;
        resizeObserver?.disconnect();
        renderer?.dispose();
        if (renderer?.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    }
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    const interactables = interactablesRef.current;
    if (!scene || !interactables) return undefined;
    if (adaptiveGroupRef.current) {
      scene.remove(adaptiveGroupRef.current);
      const old = adaptiveGroupRef.current;
      old.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((entry) => {
          entry.map?.dispose?.();
          entry.dispose?.();
        });
        else {
          object.material?.map?.dispose?.();
          object.material?.dispose?.();
        }
      });
      const index = interactables.indexOf(old);
      if (index >= 0) interactables.splice(index, 1);
      adaptiveGroupRef.current = null;
    }
    if (!environment?.equipment?.length) return undefined;

    let cancelled = false;
    const nextGroup = new THREE.Group();
    nextGroup.name = 'adaptive-environment-equipment';
    const loader = new GLTFLoader();
    loader.setCrossOrigin('anonymous');
    const equipment = environment.equipment.slice(0, 5);

    equipment.forEach((label, index) => {
      const x = -1.72 + index * 0.86;
      const asset = adaptiveAssetFor(label);
      if (!asset) {
        const fallback = buildAdaptiveEquipmentGroup({ ...environment, equipment: [label] });
        const item = fallback.children[0];
        if (item) {
          item.position.x = x;
          item.userData = { ...item.userData, pickable: true, label, station: environment.stationKey || 'bench' };
          nextGroup.add(item);
        }
        fallback.clear();
        return;
      }

      loader.load(
        ADAPTIVE_ASSET_BASE + asset.file,
        (gltf) => {
          if (cancelled) {
            gltf.scene.traverse((part) => {
              part.geometry?.dispose?.();
              if (Array.isArray(part.material)) part.material.forEach((entry) => entry.dispose?.());
              else part.material?.dispose?.();
            });
            return;
          }
          const model = gltf.scene;
          const bounds = new THREE.Box3().setFromObject(model);
          const size = bounds.getSize(new THREE.Vector3());
          if (!size.y) return;
          model.scale.setScalar(asset.height / size.y);
          const scaled = new THREE.Box3().setFromObject(model);
          const center = scaled.getCenter(new THREE.Vector3());
          model.position.set(x - center.x, 1.06 - scaled.min.y, 0.12 - center.z);
          model.name = 'adaptive-real-equipment-' + index;
          model.userData = { pickable: true, label, station: environment.stationKey || 'bench', asset: asset.file };
          model.traverse((part) => {
            if (part.isMesh) {
              part.castShadow = true;
              part.receiveShadow = true;
              part.userData = { ...part.userData, pickable: true, label, station: environment.stationKey || 'bench' };
            }
          });
          addAdaptiveModelLabel(model, label);
          nextGroup.add(model);
        },
        undefined,
        (loadError) => {
          console.warn('Adaptive laboratory model unavailable; using the procedural equipment fallback:', asset.file, loadError);
          if (cancelled) return;
          const fallback = buildAdaptiveEquipmentGroup({ ...environment, equipment: [label] });
          const item = fallback.children[0];
          if (item) {
            item.position.x = x;
            item.userData = { ...item.userData, pickable: true, label, station: environment.stationKey || 'bench' };
            nextGroup.add(item);
          }
          fallback.clear();
        }
      );
    });

    scene.add(nextGroup);
    interactables.push(nextGroup);
    adaptiveGroupRef.current = nextGroup;
    setMessage('در حال آماده‌سازی تجهیزات تخصصی برای «' + (environment.title || 'آزمایش انتخابی') + '»؛ مدل‌های واقعی در صورت دسترس‌بودن بارگذاری می‌شوند.');
    return () => { cancelled = true; };
  }, [environment]);

  function startMobile() {
    mobileActiveRef.current = true;
    setMobileActive(true);
    setMessage('با دسته سمت چپ حرکت کنید؛ برای چرخاندن دید، روی تصویر انگشت بکشید.');
  }
  function updateStick(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const length = Math.max(1, Math.hypot(dx, dy));
    const scale = Math.min(1, 38 / length);
    const x = dx * scale; const y = dy * scale;
    setStick({ x, y });
    touchMoveRef.current.x = x / 38;
    touchMoveRef.current.y = -y / 38;
  }
  function stopStick() {
    setStick({ x: 0, y: 0 });
    touchMoveRef.current.x = 0;
    touchMoveRef.current.y = 0;
  }
  function enterLab() {
    const canvas = mountRef.current?.querySelector('canvas');
    if (!canvas) {
      setError('محیط سه‌بعدی هنوز آماده نشده است.');
      return;
    }
    const pointerLock = canvas.requestPointerLock?.();
    if (pointerLock?.catch) pointerLock.catch(() => setError('مرورگر اجازه کنترل موس را نداد. روی صفحه آزمایشگاه کلیک کنید.'));
  }

  return (
    <div className="lab-first-person">
      <div className="lab-first-person-stage" ref={mountRef} aria-label="آزمایشگاه سه‌بعدی اول‌شخص" />
      <div className="lab-first-person-crosshair" aria-hidden="true">+</div>
      {!locked && !mobileActive && (
        <div className="lab-first-person-gate">
          <div className="lab-first-person-gate-card">
            <span className="lab-first-person-kicker">MODERN CHEMISTRY · IMMERSIVE LAB</span>
            <h2>ورود به آزمایشگاه تحقیقاتی</h2>
            <p>در محیط حرکت کنید، به تجهیزات نزدیک شوید و آن‌ها را انتخاب کنید.</p>
            {touchDevice ? <button type="button" onClick={startMobile}>شروع با کنترل لمسی</button> : <button type="button" onClick={enterLab}>شروع گشت‌وگذار در آزمایشگاه</button>}
            <small>{touchDevice ? 'دسته مجازی برای حرکت · کشیدن انگشت روی تصویر برای نگاه · دکمه تعامل' : 'W A S D حرکت · موس نگاه · E تعامل · Esc آزادکردن موس'}</small>
          </div>
        </div>
      )}
      <div className="lab-first-person-hud">
        <span className="lab-first-person-status">{locked ? 'محیط فعال' : 'آماده ورود'}</span>
        {heldLabel && <span>در دست: {heldLabel}</span>}
        {targetLabel && locked && <span>هدف: {targetLabel}</span>}
      </div>
      {mobileActive && (
        <div className="lab-mobile-controls">
          <div className="lab-mobile-joystick" aria-label="دسته مجازی حرکت"
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); updateStick(event); }}
            onPointerMove={(event) => { if (event.buttons) updateStick(event); }}
            onPointerUp={stopStick} onPointerCancel={stopStick}>
            <span className="lab-mobile-joystick-knob" style={{ transform: 'translate(' + stick.x + 'px,' + stick.y + 'px)' }} />
          </div>
          <button type="button" className="lab-mobile-interact" onClick={() => interactRef.current?.()}>تعامل</button>
          <button type="button" className="lab-mobile-exit" onClick={() => { stopStick(); mobileActiveRef.current = false; setMobileActive(false); }}>خروج</button>
        </div>
      )}
      <div className="lab-first-person-caption" role="status">{error || message}</div>
    </div>
  );
}
