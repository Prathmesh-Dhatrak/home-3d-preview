import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merges static meshes inside a layer Group by shared (material, castShadow, receiveShadow).
 * Reduces 250+ individual draw calls & WebGL geometries down to ~20-30 batched meshes,
 * dramatically lowering GPU/CPU overhead and VRAM while keeping full compatibility
 * with GLTFExporter, OBJExporter, live paint switching, floor cutaways, and X-Ray mode.
 */
export function optimizeGroup(rootGroup) {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const buckets = new Map();
  const toRemove = [];

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || obj.userData.noMerge || Array.isArray(obj.material)) return;
    // Skip meshes inside any ancestor marked noMerge
    let p = obj.parent;
    while (p && p !== rootGroup) {
      if (p.userData && p.userData.noMerge) return;
      p = p.parent;
    }

    const mat = obj.material;
    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${obj.renderOrder}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        renderOrder: obj.renderOrder,
        geoms: [],
      });
    }

    // Clone & normalize geometry in rootGroup-local space
    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(relMatrix);

    // Strip any mismatched extra attributes so mergeGeometries never fails
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        g.deleteAttribute(attr);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    buckets.get(key).geoms.push(g);
    toRemove.push(obj);
  });

  if (toRemove.length === 0) return rootGroup;

  // Remove old individual meshes & dispose their unmerged geometries
  for (const obj of toRemove) {
    if (obj.parent) obj.parent.remove(obj);
    if (obj.geometry) obj.geometry.dispose();
  }

  // Clean up empty intermediate groups (keep noMerge groups)
  const pruneEmpty = (node) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (child.isGroup && !child.userData.noMerge) {
        pruneEmpty(child);
        if (child.children.length === 0) node.remove(child);
      }
    }
  };
  pruneEmpty(rootGroup);

  // Add merged static meshes
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geoms, false);
    for (const g of bucket.geoms) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.renderOrder = bucket.renderOrder;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    rootGroup.add(mesh);
  }

  return rootGroup;
}
