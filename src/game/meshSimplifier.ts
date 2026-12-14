import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  MeshoptSimplifier,
  type MeshoptSimplifyFlag,
} from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

export interface SimplifyStaticOptions {
  /** Target triangle ratio in (0, 1], e.g. 0.35 keeps ~35% of triangles. */
  targetRatio: number;
  /** Skip simplification if triangle count is already <= minTriangles. */
  minTriangles?: number;
  /** Maximum geometric error tolerated by MeshoptSimplifier (relative to mesh scale). */
  maxError?: number;
  /** Preserve open mesh borders to avoid holes/cracks at seams. */
  lockBorder?: boolean;
  /** Allow MeshoptSimplifier to collapse across split attributes / UV seams. */
  permissive?: boolean;
  /**
   * When flat-shaded/split normals prevent vertex welding (common in faceted cartoon outlines),
   * re-weld positions without normals, simplify, and recompute smooth vertex normals.
   */
  allowSmoothWeld?: boolean;
}

export interface SimplifyIndexedOptions {
  targetRatio: number;
  minTriangles?: number;
  maxError?: number;
  lockBorder?: boolean;
  permissive?: boolean;
}

let simplifierReady = false;
let initPromise: Promise<boolean> | null = null;

/**
 * Initializes the MeshoptSimplifier WASM runtime once per session.
 * Safe to call repeatedly across asset loaders; fails softly to `false`.
 */
export async function initMeshSimplifier(): Promise<boolean> {
  if (simplifierReady && MeshoptSimplifier.supported) return true;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await MeshoptSimplifier.ready;
        simplifierReady = Boolean(MeshoptSimplifier.supported);
      } catch {
        simplifierReady = false;
      }
      return simplifierReady;
    })();
  }
  return initPromise;
}

/**
 * Synchronous readiness check after `initMeshSimplifier()` has resolved.
 */
export function isMeshSimplifierReady(): boolean {
  return simplifierReady && Boolean(MeshoptSimplifier.supported);
}

function getTriangleCount(geo: THREE.BufferGeometry): number {
  const index = geo.getIndex();
  if (index) return Math.floor(index.count / 3);
  const pos = geo.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function extractTightFloat32Positions(
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
): Float32Array {
  if (
    !(pos as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute &&
    pos instanceof THREE.BufferAttribute &&
    pos.array instanceof Float32Array &&
    pos.itemSize === 3 &&
    !pos.normalized
  ) {
    return pos.array;
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    out[i * 3] = pos.getX(i);
    out[i * 3 + 1] = pos.getY(i);
    out[i * 3 + 2] = pos.getZ(i);
  }
  return out;
}

function toUint32IndexArray(index: THREE.BufferAttribute): Uint32Array {
  if (index.array instanceof Uint32Array) {
    return index.array;
  }
  const out = new Uint32Array(index.count);
  for (let i = 0; i < index.count; i++) {
    out[i] = index.getX(i);
  }
  return out;
}

function createTypedIndexAttribute(indices: Uint32Array, vertexCount: number): THREE.BufferAttribute {
  if (vertexCount <= 65535) {
    return new THREE.BufferAttribute(new Uint16Array(indices), 1);
  }
  return new THREE.BufferAttribute(indices, 1);
}

function compactGeometryFromIndices(
  sourceGeo: THREE.BufferGeometry,
  indices: Uint32Array
): THREE.BufferGeometry {
  const pos = sourceGeo.getAttribute('position');
  const vertCount = pos.count;
  const remap = new Int32Array(vertCount);
  remap.fill(-1);

  let nextVert = 0;
  const remappedIndices = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i++) {
    const oldIdx = indices[i];
    let mapped = remap[oldIdx];
    if (mapped === -1) {
      mapped = nextVert++;
      remap[oldIdx] = mapped;
    }
    remappedIndices[i] = mapped;
  }

  const compactGeo = new THREE.BufferGeometry();
  for (const attrName of Object.keys(sourceGeo.attributes)) {
    const srcAttr = sourceGeo.getAttribute(attrName);
    if (!srcAttr) continue;

    const itemSize = srcAttr.itemSize;
    const isInterleaved = Boolean((srcAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute);
    const ArrayCtor =
      !isInterleaved &&
      srcAttr instanceof THREE.BufferAttribute &&
      (srcAttr.array instanceof Float32Array ||
        srcAttr.array instanceof Uint16Array ||
        srcAttr.array instanceof Uint8Array ||
        srcAttr.array instanceof Int16Array ||
        srcAttr.array instanceof Int8Array)
        ? (srcAttr.array.constructor as { new (len: number): Float32Array | Uint16Array | Uint8Array | Int16Array | Int8Array })
        : Float32Array;

    const dstArr = new ArrayCtor(nextVert * itemSize);
    for (let oldIdx = 0; oldIdx < vertCount; oldIdx++) {
      const newIdx = remap[oldIdx];
      if (newIdx === -1) continue;
      const baseDst = newIdx * itemSize;
      if (itemSize >= 1) dstArr[baseDst] = srcAttr.getX(oldIdx);
      if (itemSize >= 2) dstArr[baseDst + 1] = srcAttr.getY(oldIdx);
      if (itemSize >= 3) dstArr[baseDst + 2] = srcAttr.getZ(oldIdx);
      if (itemSize >= 4) dstArr[baseDst + 3] = srcAttr.getW(oldIdx);
    }
    compactGeo.setAttribute(attrName, new THREE.BufferAttribute(dstArr, itemSize, srcAttr.normalized));
  }

  compactGeo.setIndex(createTypedIndexAttribute(remappedIndices, nextVert));
  compactGeo.computeBoundingBox();
  compactGeo.computeBoundingSphere();
  return compactGeo;
}

/**
 * Decimates a static (non-skinned, non-morph) BufferGeometry using MeshoptSimplifier.
 * Welds unindexed/duplicate vertices before simplification and compacts the final buffers.
 */
export function simplifyStaticGeometry(
  geo: THREE.BufferGeometry,
  opts: SimplifyStaticOptions
): THREE.BufferGeometry {
  if (!isMeshSimplifierReady()) return geo;

  const minTriangles = opts.minTriangles ?? 300;
  const origTriCount = getTriangleCount(geo);
  if (origTriCount <= minTriangles) return geo;

  const ratio = Math.min(0.95, Math.max(0.05, opts.targetRatio));
  const targetTriCount = Math.max(minTriangles, Math.floor(origTriCount * ratio));
  if (targetTriCount >= origTriCount) return geo;

  const targetIndexCount = targetTriCount * 3;
  const maxError = opts.maxError ?? 0.02;
  const flags: MeshoptSimplifyFlag[] = [];
  if (opts.lockBorder !== false) flags.push('LockBorder');
  if (opts.permissive) flags.push('Permissive');

  let workGeo = geo.clone();
  let ownedWorkGeo = true;
  let recomputeNormals = false;

  try {
    // Weld unindexed or split-edge geometry so MeshoptSimplifier can collapse shared edges.
    if (!workGeo.getIndex() || (workGeo.getAttribute('position')?.count ?? 0) > origTriCount * 2.2) {
      const welded = mergeVertices(workGeo, 1e-4);
      workGeo.dispose();
      workGeo = welded;
    }

    const posAttrAfterWeld = workGeo.getAttribute('position');
    if (
      opts.allowSmoothWeld &&
      posAttrAfterWeld &&
      posAttrAfterWeld.count > origTriCount * 2.1 &&
      workGeo.getAttribute('normal')
    ) {
      workGeo.deleteAttribute('normal');
      const smoothWelded = mergeVertices(workGeo, 1e-4);
      workGeo.dispose();
      workGeo = smoothWelded;
      recomputeNormals = true;
    }

    const posAttr = workGeo.getAttribute('position');
    const idxAttr = workGeo.getIndex();
    if (!posAttr || !idxAttr) {
      workGeo.dispose();
      return geo;
    }

    const u32Indices = toUint32IndexArray(idxAttr);
    const posF32 = extractTightFloat32Positions(posAttr);
    const [simplifiedIndices] = MeshoptSimplifier.simplify(
      u32Indices,
      posF32,
      3,
      targetIndexCount,
      maxError,
      flags
    );

    const newTriCount = Math.floor(simplifiedIndices.length / 3);
    if (newTriCount < 4 || newTriCount >= origTriCount * 0.96) {
      workGeo.dispose();
      return geo;
    }

    const compacted = compactGeometryFromIndices(workGeo, simplifiedIndices);
    if (recomputeNormals || !compacted.getAttribute('normal')) {
      compacted.computeVertexNormals();
    }
    workGeo.dispose();
    ownedWorkGeo = false;
    return compacted;
  } catch {
    if (ownedWorkGeo) workGeo.dispose();
    return geo;
  }
}

/**
 * Simplifies an already-indexed BufferGeometry in place by updating ONLY its index buffer.
 * Keeps every vertex attribute (`skinIndex`, `skinWeight`, `aOutlineNormal`, `aOutlineScale`,
 * morph attributes) untouched so skeletal rigs and custom outline shaders remain 100% valid.
 */
export function simplifyIndexedAttributesInPlace(
  geo: THREE.BufferGeometry,
  opts: SimplifyIndexedOptions
): boolean {
  if (!isMeshSimplifierReady()) return false;

  const idxAttr = geo.getIndex();
  const posAttr = geo.getAttribute('position');
  if (!idxAttr || !posAttr) return false;

  const origTriCount = Math.floor(idxAttr.count / 3);
  const minTriangles = opts.minTriangles ?? 600;
  if (origTriCount <= minTriangles) return false;

  const ratio = Math.min(0.95, Math.max(0.08, opts.targetRatio));
  const targetTriCount = Math.max(minTriangles, Math.floor(origTriCount * ratio));
  if (targetTriCount >= origTriCount) return false;

  const flags: MeshoptSimplifyFlag[] = [];
  if (opts.lockBorder !== false) flags.push('LockBorder');
  if (opts.permissive) flags.push('Permissive');
  const u32Indices = toUint32IndexArray(idxAttr);
  const posF32 = extractTightFloat32Positions(posAttr);

  try {
    const [simplifiedIndices] = MeshoptSimplifier.simplify(
      u32Indices,
      posF32,
      3,
      targetTriCount * 3,
      opts.maxError ?? 0.02,
      flags
    );
    const newTriCount = Math.floor(simplifiedIndices.length / 3);
    if (newTriCount < 4 || newTriCount >= origTriCount * 0.95) {
      return false;
    }

    geo.setIndex(createTypedIndexAttribute(simplifiedIndices, posAttr.count));
    return true;
  } catch {
    return false;
  }
}

/**
 * Simplifies both indexed and non-indexed meshes (such as FBXLoader imports) while preserving
 * skeletal `skinIndex`/`skinWeight` attributes when present. Returns the original geometry if
 * morph targets exist or decimation yields negligible reduction.
 */
export function simplifyGeometryPreservingAttributes(
  geo: THREE.BufferGeometry,
  opts: SimplifyIndexedOptions
): THREE.BufferGeometry {
  if (!isMeshSimplifierReady()) return geo;
  if (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) {
    const cloned = geo.clone();
    if (simplifyIndexedAttributesInPlace(cloned, opts)) {
      return cloned;
    }
    cloned.dispose();
    return geo;
  }

  const origTriCount = getTriangleCount(geo);
  const minTriangles = opts.minTriangles ?? 600;
  if (origTriCount <= minTriangles) return geo;

  let workGeo = geo.clone();
  try {
    if (!workGeo.getIndex() || (workGeo.getAttribute('position')?.count ?? 0) > origTriCount * 2.2) {
      const welded = mergeVertices(workGeo, 1e-4);
      workGeo.dispose();
      workGeo = welded;
    }

    const ok = simplifyIndexedAttributesInPlace(workGeo, opts);
    if (!ok) {
      workGeo.dispose();
      return geo;
    }

    const idx = workGeo.getIndex();
    if (!idx) {
      workGeo.dispose();
      return geo;
    }
    const compacted = compactGeometryFromIndices(workGeo, toUint32IndexArray(idx));
    workGeo.dispose();
    return compacted;
  } catch {
    workGeo.dispose();
    return geo;
  }
}
