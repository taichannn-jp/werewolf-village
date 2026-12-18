import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TEXTURE_NAMES = [
  'wood_albedo', 'wood_normal', 'wood_roughness',
  'plaster_albedo', 'plaster_normal', 'plaster_roughness',
  'slate_albedo', 'slate_normal', 'slate_roughness',
  'stone_albedo', 'stone_normal', 'stone_roughness',
  'cobble_albedo', 'cobble_normal', 'cobble_roughness',
  'bark_albedo', 'bark_normal', 'bark_roughness',
  'foliage_albedo', 'foliage_normal', 'foliage_roughness',
  'fur_albedo', 'fur_normal', 'fur_roughness',
  'grass_albedo', 'grass_normal', 'grass_roughness',
  'dirt_albedo', 'dirt_normal', 'dirt_roughness',
  'fabric_albedo', 'fabric_normal', 'fabric_roughness',
];

const ASSET_NAMES = [
  'house',
  'town_hall',
  'emergency_bell',
  'street_lamp',
  'tree_pine',
  'tree_oak',
  'char_male_sturdy',
  'char_male_slim',
  'char_female_dress',
  'char_female_slim',
  'werewolf',
  'plaza',
  'well',
  'barrel',
  'crate',
  'firewood',
  'fence',
  'bench',
];

// Published build ships assets base64-encoded (.glb.b64 / .webp.b64,
// text-only push path, same as London 1675). Locally the plain binary
// is used as fallback when the .b64 file is absent.
function decodeB64(b64) {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function loadAllBlenderAssets() {
  const textureBlobs = new Map();
  const loadedTextures = {};

  await Promise.all(
    TEXTURE_NAMES.map(async (name) => {
      try {
        let buf = null;
        const res = await fetch(`./assets/textures/${name}.webp.b64`);
        if (res.ok) {
          buf = decodeB64(await res.text());
        } else {
          const plain = await fetch(`./assets/textures/${name}.webp`);
          if (plain.ok) buf = new Uint8Array(await plain.arrayBuffer());
        }
        if (buf) {
          const url = URL.createObjectURL(new Blob([buf], { type: 'image/webp' }));
          textureBlobs.set(name, url);
        }
      } catch (_) {
        // Fallback: let GLTFLoader or box fallback handle missing textures silently
      }
    })
  );

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const m = url.match(/textures\/([\w-]+)\.webp/);
    return (m && textureBlobs.get(m[1])) || url;
  });

  const loader = new GLTFLoader(manager);
  const assets = {};

  await Promise.all(
    ASSET_NAMES.map(async (name) => {
      try {
        let gltf;
        const res = await fetch(`./assets/${name}.glb.b64`);
        if (res.ok) {
          const bytes = decodeB64(await res.text());
          gltf = await loader.parseAsync(bytes.buffer, './assets/');
        } else {
          gltf = await loader.loadAsync(`./assets/${name}.glb`);
        }
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        assets[name] = gltf.scene;
      } catch (err) {
        console.warn(`[assets] Failed to load ${name}.glb, using box fallback:`, err?.message || err);
        assets[name] = null;
      }
    })
  );

  // Also load ground/path textures for Three.js terrain surfaces if available
  const texLoader = new THREE.TextureLoader();
  for (const name of ['grass_albedo', 'grass_normal', 'grass_roughness', 'dirt_albedo', 'dirt_normal', 'dirt_roughness']) {
    const blobUrl = textureBlobs.get(name);
    if (blobUrl) {
      try {
        const t = await texLoader.loadAsync(blobUrl);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        if (name.endsWith('albedo')) t.colorSpace = THREE.SRGBColorSpace;
        loadedTextures[name] = t;
      } catch (_) {}
    }
  }

  return { assets, textures: loadedTextures };
}

export function extractRigFromScene(srcScene) {
  const root = srcScene.clone(true);
  const findPart = (suffix) => {
    let found = null;
    root.traverse((c) => {
      if (!found && c.name && c.name.endsWith(suffix)) found = c;
    });
    return found;
  };
  const torso = findPart('_Torso');
  const shoulders = findPart('_Shoulders');
  const headG = findPart('_Head');
  const armL = findPart('_ArmL');
  const armR = findPart('_ArmR');
  const legL = findPart('_LegL');
  const legR = findPart('_LegR');
  if (!torso || !shoulders || !headG || !armL || !armR || !legL || !legR) return null;
  return {
    root,
    torso,
    shoulders,
    shouldersBaseY: shoulders.position.y,
    headG,
    arms: [armL, armR],
    legs: [legL, legR],
  };
}

export function tintCharacterMaterials(root, clothHex, hairHex) {
  const mainCol = new THREE.Color(clothHex);
  const darkCol = mainCol.clone().multiplyScalar(0.55);
  const hairCol = new THREE.Color(hairHex);
  const seen = new Map();
  root.traverse((c) => {
    if (!c.isMesh) return;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      if (seen.has(m)) return seen.get(m);
      let cloned = m;
      if (m.name && (m.name.includes('Mat_FabricDark') || m.name.includes('Mat_Fabric') || m.name.includes('Mat_Hair'))) {
        cloned = m.clone();
        if (m.name.includes('Mat_FabricDark')) cloned.color.copy(darkCol);
        else if (m.name.includes('Mat_Fabric')) cloned.color.copy(mainCol);
        else if (m.name.includes('Mat_Hair')) cloned.color.copy(hairCol);
      }
      seen.set(m, cloned);
      return cloned;
    });
    c.material = Array.isArray(c.material) ? nextMats : nextMats[0];
  });
}

export function buildInstancedTrees(pineSrc, oakSrc, treePlacements) {
  const group = new THREE.Group();
  group.name = 'InstancedTrees';

  const makeBatch = (src, list) => {
    if (!src || !list.length) return;
    src.updateMatrixWorld(true);
    const meshes = [];
    src.traverse((c) => {
      if (c.isMesh && c.geometry) {
        const geo = c.geometry.clone();
        geo.applyMatrix4(c.matrixWorld);
        meshes.push({ geo, mat: c.material });
      }
    });
    for (const { geo, mat } of meshes) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      im.castShadow = true;
      im.receiveShadow = true;
      const dummy = new THREE.Object3D();
      list.forEach((tr, idx) => {
        dummy.position.set(tr.x, 0, tr.z);
        dummy.rotation.set(0, tr.ry, 0);
        dummy.scale.setScalar(tr.scale);
        dummy.updateMatrix();
        im.setMatrixAt(idx, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    }
  };

  makeBatch(pineSrc, treePlacements.filter((t) => t.kind === 'pine'));
  makeBatch(oakSrc, treePlacements.filter((t) => t.kind === 'oak'));
  return group;
}
