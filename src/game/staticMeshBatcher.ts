import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type MergedLodBucket = 'occ' | 'lod0' | 'lod1' | 'lod2' | 'base';

export interface StaticMergeOptions {
  /** Agrupa malhas por faixa de LOD para preservar o culling de distância em getOrBuildLodCache */
  preserveLodBuckets?: boolean;
  /** Unifica materiais lisos idênticos dentro do mesmo grupo para reduzir ainda mais draw calls */
  dedupeMaterialsWithinGroup?: boolean;
  /** Assa cores sólidas de materiais lisos em vertexColors para fundir peças multicoloridas em 1 draw call */
  bakeVertexColors?: boolean;
  /** Subárvores que retornarem true permanecem intactas (ex: pivôs animados) */
  shouldSkipSubtree?: (obj: THREE.Object3D) => boolean;
}

const DEFAULT_ANIMATED_FLAGS = [
  'isPalmCrown',
  'isDynamicBillboard',
  'isDynamicBeachKite',
  'noStaticMerge',
] as const;

function defaultShouldSkipSubtree(obj: THREE.Object3D): boolean {
  const ud = obj.userData;
  if (!ud) return false;
  for (let i = 0; i < DEFAULT_ANIMATED_FLAGS.length; i++) {
    if (ud[DEFAULT_ANIMATED_FLAGS[i]]) return true;
  }
  return false;
}

function flipTriangleWinding(geo: THREE.BufferGeometry): void {
  const idx = geo.getIndex();
  if (idx) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i + 2 < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
    return;
  }

  for (const attr of Object.values(geo.attributes)) {
    if (!(attr instanceof THREE.BufferAttribute)) continue;
    const itemSize = attr.itemSize;
    const arr = attr.array as Float32Array;
    for (let i = 0; i + 2 < attr.count; i += 3) {
      const a = (i + 1) * itemSize;
      const b = (i + 2) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        const tmp = arr[a + k];
        arr[a + k] = arr[b + k];
        arr[b + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

function hasAnyTextureMap(mat: THREE.Material): boolean {
  const anyMat = mat as THREE.MeshStandardMaterial;
  return Boolean(
    anyMat.map ||
      anyMat.alphaMap ||
      anyMat.bumpMap ||
      anyMat.normalMap ||
      anyMat.roughnessMap ||
      anyMat.metalnessMap ||
      anyMat.emissiveMap ||
      anyMat.aoMap
  );
}

function isMergeableMaterialType(mat: THREE.Material): boolean {
  return (
    mat instanceof THREE.MeshStandardMaterial ||
    mat instanceof THREE.MeshBasicMaterial ||
    mat instanceof THREE.MeshToonMaterial ||
    mat instanceof THREE.LineBasicMaterial
  );
}

function supportsVertexColorBake(mat: THREE.Material, allowBake: boolean): boolean {
  if (!allowBake || !isMergeableMaterialType(mat)) return false;
  if (hasAnyTextureMap(mat)) return false;
  const ud = mat.userData || {};
  const hasForeignCompile =
    mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && !ud.isStandardWorldCurvatureOnly;
  if (hasForeignCompile) return false;
  if ((ud.hasWorldCurvature && !ud.isStandardWorldCurvatureOnly) || ud.noVertexColorBake) {
    return false;
  }
  const emHex = (mat as THREE.MeshStandardMaterial).emissive
    ? (mat as THREE.MeshStandardMaterial).emissive.getHex()
    : 0;
  // Emissive stays in its own glow bucket because vertex colors tint diffuse only
  return emHex === 0;
}

const sharedBakedVcCurvedMaterials = new Map<string, THREE.Material>();

function buildHorizonFogSig(fogCfg: unknown): string {
  if (!fogCfg || typeof fogCfg !== 'object') return 'noFog';
  const f = fogCfg as { minFog?: number; maxFog?: number; clearHeightY?: number };
  return `${Number(f.minFog ?? 0).toFixed(3)}_${Number(f.maxFog ?? 0).toFixed(3)}_${Number(f.clearHeightY ?? 0).toFixed(1)}`;
}

function buildMaterialSignature(mat: THREE.Material, ignoreColor = false): string | null {
  if (!isMergeableMaterialType(mat)) {
    return null;
  }
  const anyMat = mat as THREE.MeshStandardMaterial & {
    gradientMap?: THREE.Texture | null;
    flatShading?: boolean;
  };
  const ud = mat.userData || {};
  const hasForeignCompile =
    mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && !ud.isStandardWorldCurvatureOnly;
  // Materiais com mapa de textura ou shader customizado não devem ser colapsados às cegas
  if (
    hasAnyTextureMap(mat) ||
    hasForeignCompile ||
    (ud.hasWorldCurvature && !ud.isStandardWorldCurvatureOnly)
  ) {
    return null;
  }

  const colHex = ignoreColor ? '*' : anyMat.color ? anyMat.color.getHex() : 0xffffff;
  const emHex = anyMat.emissive ? anyMat.emissive.getHex() : 0;
  const rough =
    typeof anyMat.roughness === 'number'
      ? ignoreColor
        ? anyMat.roughness < 0.36
          ? 'gloss'
          : anyMat.roughness < 0.68
          ? 'satin'
          : 'matte'
        : anyMat.roughness.toFixed(3)
      : '-';
  const metal =
    typeof anyMat.metalness === 'number'
      ? ignoreColor
        ? anyMat.metalness < 0.22
          ? 'diel'
          : anyMat.metalness < 0.68
          ? 'semi'
          : 'metal'
        : anyMat.metalness.toFixed(3)
      : '-';
  const gradId = anyMat.gradientMap ? anyMat.gradientMap.uuid : '';

  return [
    mat.type,
    colHex,
    ignoreColor ? '*' : mat.vertexColors ? 1 : 0,
    emHex,
    typeof anyMat.emissiveIntensity === 'number' ? anyMat.emissiveIntensity.toFixed(2) : '-',
    rough,
    metal,
    anyMat.wireframe ? 1 : 0,
    anyMat.flatShading ? 1 : 0,
    gradId,
    mat.transparent ? 1 : 0,
    mat.opacity.toFixed(3),
    mat.depthWrite ? 1 : 0,
    mat.depthTest ? 1 : 0,
    mat.side,
    (mat as THREE.MeshStandardMaterial).fog !== false ? 1 : 0,
    mat.alphaTest.toFixed(3),
    mat.polygonOffset ? `${mat.polygonOffsetFactor}_${mat.polygonOffsetUnits}` : '0',
    ud.isFavelaFadeMat ? 1 : 0,
    ud.isUpperFavelaTier ? 1 : 0,
    ud.hasWorldCurvature
      ? `${ud.isPalmFrondMat ? 'wcP' : ud.skipColorGrade ? 'wcS' : 'wcG'}_${buildHorizonFogSig(ud.horizonDepthFog)}`
      : `noWc_${buildHorizonFogSig(ud.horizonDepthFog)}`,
  ].join('|');
}

function classifyLodBucket(
  obj: THREE.Object3D,
  rootGroup: THREE.Object3D,
  relScale: THREE.Vector3
): MergedLodBucket {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== rootGroup) {
    if (cur.userData?.occludableLowerTier) return 'occ';
    cur = cur.parent;
  }

  if (obj.userData?.lod2MaxNode) {
    return 'lod2';
  }

  if (obj instanceof THREE.LineSegments || obj.userData?.isOutlineMesh) {
    return 'lod0';
  }

  const mesh = obj as THREE.Mesh;
  if (mesh.geometry?.type === 'TubeGeometry') {
    return 'lod1';
  }

  const sx = Math.abs(relScale.x);
  const sy = Math.abs(relScale.y);
  const sz = Math.abs(relScale.z);
  const approxVol = sx * sy * sz;
  if (approxVol < 0.24 || Math.min(sx, sy, sz) < 0.07) {
    return 'lod0';
  }
  if (approxVol < 1.85) {
    return 'lod1';
  }
  if (approxVol < 16.0) {
    return 'lod2';
  }
  return 'base';
}

function ensureFloat32Attributes(geo: THREE.BufferGeometry): void {
  for (const attr of Object.values(geo.attributes)) {
    if (attr instanceof THREE.BufferAttribute && !(attr.array instanceof Float32Array)) {
      const f32 = new Float32Array(attr.count * attr.itemSize);
      for (let i = 0; i < attr.count; i++) {
        const base = i * attr.itemSize;
        f32[base] = attr.getX(i);
        if (attr.itemSize >= 2) f32[base + 1] = attr.getY(i);
        if (attr.itemSize >= 3) f32[base + 2] = attr.getZ(i);
        if (attr.itemSize >= 4) f32[base + 3] = attr.getW(i);
      }
      attr.array = f32;
      attr.normalized = false;
    }
  }
}

/**
 * Funde malhas estáticas que compartilham o mesmo material (e faixa de LOD) em um único
 * BufferGeometry por grupo, reduzindo drasticamente draw calls no celular sem alterar o visual.
 */
export function mergeStaticMeshesInGroup(
  rootGroup: THREE.Object3D,
  options: StaticMergeOptions = {}
): { beforeCount: number; afterCount: number } {
  const preserveLod = options.preserveLodBuckets !== false;
  const dedupeMats = options.dedupeMaterialsWithinGroup !== false;
  const bakeVertexColors = options.bakeVertexColors !== false;
  const skipFn = options.shouldSkipSubtree;

  rootGroup.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const relScale = new THREE.Vector3();

  interface Candidate {
    obj: THREE.Mesh | THREE.LineSegments;
    isLine: boolean;
    rawMat: THREE.Material;
    colorHex: number;
    colorLinear: [number, number, number];
    hadVertexColors: boolean;
    lodBucket: MergedLodBucket;
    relMatrix: THREE.Matrix4;
    isOutline: boolean;
  }

  const matPool = new Map<string, THREE.Material>();
  const resolveMaterialGroupId = (
    mat: THREE.Material,
    allowVcBake: boolean
  ): { groupId: string; isUntextured: boolean } => {
    const untextured = isMergeableMaterialType(mat) && !hasAnyTextureMap(mat);
    if (!dedupeMats) {
      return { groupId: mat.uuid, isUntextured: untextured };
    }
    const sig = buildMaterialSignature(mat, allowVcBake);
    if (!sig) {
      return { groupId: mat.uuid, isUntextured: untextured };
    }
    if (allowVcBake) {
      return { groupId: `vc:${sig}`, isUntextured: true };
    }
    let canon = matPool.get(sig);
    if (!canon) {
      canon = mat;
      matPool.set(sig, canon);
    }
    return { groupId: canon.uuid, isUntextured: untextured };
  };

  interface Bucket {
    isLine: boolean;
    isUntextured: boolean;
    allowVcBake: boolean;
    lodBucket: MergedLodBucket;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    frustumCulled: boolean;
    isOutline: boolean;
    items: Candidate[];
  }

  const buckets = new Map<string, Bucket>();
  let beforeCount = 0;

  const visit = (obj: THREE.Object3D, skippedByAncestor: boolean) => {
    const selfSkipped =
      skippedByAncestor ||
      (obj !== rootGroup && (defaultShouldSkipSubtree(obj) || Boolean(skipFn?.(obj))));
    if (selfSkipped) return;

    const isMesh =
      obj instanceof THREE.Mesh &&
      !(obj as THREE.InstancedMesh).isInstancedMesh &&
      !(obj as THREE.SkinnedMesh).isSkinnedMesh;
    const isLine = obj instanceof THREE.LineSegments;

    if (obj !== rootGroup && (isMesh || isLine) && obj.visible) {
      beforeCount++;
      const renderObj = obj as THREE.Mesh | THREE.LineSegments;
      const geo = renderObj.geometry;
      const rawMat = renderObj.material;
      const hasMorphs = Boolean(geo?.morphAttributes && Object.keys(geo.morphAttributes).length > 0);
      if (geo && rawMat && !Array.isArray(rawMat) && geo.attributes?.position && !hasMorphs) {
        const allowVcBake = supportsVertexColorBake(rawMat, bakeVertexColors);
        const { groupId, isUntextured } = resolveMaterialGroupId(rawMat, allowVcBake);
        const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, renderObj.matrixWorld);
        relScale.setFromMatrixScale(relMatrix);
        const lodBucket = preserveLod ? classifyLodBucket(renderObj, rootGroup, relScale) : 'base';
        const isOutline = Boolean(renderObj.userData?.isOutlineMesh || renderObj.userData?.isCartoonOutline || isLine);
        const isOutlineShader =
          isOutline && rawMat instanceof THREE.ShaderMaterial && !hasAnyTextureMap(rawMat);
        const stripUntexAttrs = isUntextured || isOutlineShader;

        // Para materiais sem textura nem shader customizado, unificamos índices e removemos UV supérfluo no merge
        const compatSig = stripUntexAttrs
          ? isOutlineShader
            ? 'out-sh'
            : 'untex'
          : `${geo.index ? 'I' : 'N'}:${Object.keys(geo.attributes).sort().join(',')}`;

        const key = [
          isLine ? 'L' : 'M',
          lodBucket,
          groupId,
          renderObj.castShadow ? 1 : 0,
          renderObj.receiveShadow ? 1 : 0,
          renderObj.renderOrder,
          renderObj.frustumCulled ? 1 : 0,
          compatSig,
        ].join('#');

        const matColor = (rawMat as THREE.MeshStandardMaterial).color;
        const colorHex = matColor ? matColor.getHex() : 0xffffff;
        const colorLinear: [number, number, number] = matColor
          ? [matColor.r, matColor.g, matColor.b]
          : [1, 1, 1];

        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            isLine,
            isUntextured: stripUntexAttrs,
            allowVcBake,
            lodBucket,
            castShadow: renderObj.castShadow,
            receiveShadow: renderObj.receiveShadow,
            renderOrder: renderObj.renderOrder,
            frustumCulled: renderObj.frustumCulled,
            isOutline,
            items: [],
          };
          buckets.set(key, bucket);
        } else if (isOutline) {
          bucket.isOutline = true;
        }

        bucket.items.push({
          obj: renderObj,
          isLine,
          rawMat,
          colorHex,
          colorLinear,
          hadVertexColors: Boolean(rawMat.vertexColors && geo.attributes.color),
          lodBucket,
          relMatrix,
          isOutline,
        });
      }
    }

    for (let i = 0; i < obj.children.length; i++) {
      visit(obj.children[i], false);
    }
  };

  visit(rootGroup, false);

  let afterCount = beforeCount;

  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) continue;

    const distinctColors = new Set<number>();
    let anyPreVertexColors = false;
    let hasAnyIndex = false;
    let hasAnyNonIndex = false;
    let anyHasNormal = false;

    for (const item of bucket.items) {
      distinctColors.add(item.colorHex);
      if (item.hadVertexColors) anyPreVertexColors = true;
      if (item.obj.geometry.index) hasAnyIndex = true;
      else hasAnyNonIndex = true;
      if (item.obj.geometry.attributes.normal) anyHasNormal = true;
    }

    const useVertexColorBake = bucket.allowVcBake && (distinctColors.size > 1 || anyPreVertexColors);
    const mustDeindex = hasAnyIndex && hasAnyNonIndex;
    const mustNormalizeNormals = !bucket.isLine && anyHasNormal;

    const preparedGeos: THREE.BufferGeometry[] = [];
    for (const item of bucket.items) {
      let clone = item.obj.geometry.clone();
      ensureFloat32Attributes(clone);
      if (mustDeindex && clone.index) {
        const nonIdx = clone.toNonIndexed();
        clone.dispose();
        clone = nonIdx;
      }
      clone.applyMatrix4(item.relMatrix);
      if (!item.isLine && item.relMatrix.determinant() < 0) {
        flipTriangleWinding(clone);
      }

      if (bucket.isUntextured) {
        clone.deleteAttribute('uv');
        clone.deleteAttribute('uv1');
        clone.deleteAttribute('tangent');
      }
      if (mustNormalizeNormals && !clone.attributes.normal) {
        clone.computeVertexNormals();
      } else if (bucket.isLine && clone.attributes.normal) {
        clone.deleteAttribute('normal');
      }

      if (useVertexColorBake) {
        const pos = clone.attributes.position;
        const vCount = pos.count;
        const colors = new Float32Array(vCount * 3);
        const [cr, cg, cb] = item.colorLinear;
        const existingColor = item.hadVertexColors ? clone.attributes.color : undefined;
        if (existingColor) {
          for (let i = 0; i < vCount; i++) {
            const k = i * 3;
            colors[k] = existingColor.getX(i) * cr;
            colors[k + 1] = existingColor.getY(i) * cg;
            colors[k + 2] = existingColor.getZ(i) * cb;
          }
        } else {
          for (let i = 0; i < vCount; i++) {
            const k = i * 3;
            colors[k] = cr;
            colors[k + 1] = cg;
            colors[k + 2] = cb;
          }
        }
        clone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      } else if (bucket.isUntextured && !anyPreVertexColors && clone.attributes.color) {
        clone.deleteAttribute('color');
      }

      preparedGeos.push(clone);
    }

    const merged = mergeGeometries(preparedGeos, false);
    for (const g of preparedGeos) g.dispose();
    if (!merged) continue;

    let finalMat = bucket.items[0].rawMat;
    if (useVertexColorBake) {
      const canShareCurved =
        Boolean(finalMat.userData?.isStandardWorldCurvatureOnly) &&
        !finalMat.transparent &&
        finalMat.opacity >= 0.999 &&
        !finalMat.userData?.isFavelaFadeMat;
      const cacheKey = canShareCurved ? buildMaterialSignature(finalMat, true) : null;
      const existingShared = cacheKey ? sharedBakedVcCurvedMaterials.get(cacheKey) : undefined;
      if (existingShared) {
        finalMat = existingShared;
      } else {
        const cloned = finalMat.clone();
        cloned.userData = { ...finalMat.userData };
        if ('color' in cloned && cloned.color instanceof THREE.Color) {
          cloned.color.setHex(0xffffff);
        }
        cloned.vertexColors = true;
        cloned.needsUpdate = true;
        if (cacheKey) {
          sharedBakedVcCurvedMaterials.set(cacheKey, cloned);
        }
        finalMat = cloned;
      }
    }

    for (const item of bucket.items) {
      item.obj.parent?.remove(item.obj);
    }

    const mergedObj = bucket.isLine
      ? new THREE.LineSegments(merged, finalMat)
      : new THREE.Mesh(merged, finalMat);

    mergedObj.castShadow = bucket.castShadow;
    mergedObj.receiveShadow = bucket.receiveShadow;
    mergedObj.renderOrder = bucket.renderOrder;
    mergedObj.frustumCulled = bucket.frustumCulled;
    mergedObj.userData.noCartoonOutline = true;
    mergedObj.userData.hasCartoonOutline = true;
    mergedObj.userData.isBatchMergedMesh = true;
    if (preserveLod) {
      mergedObj.userData.mergedLodBucket = bucket.lodBucket;
      if (bucket.lodBucket === 'occ') {
        mergedObj.userData.occludableLowerTier = true;
      }
    }
    if (bucket.isOutline) {
      mergedObj.userData.isOutlineMesh = true;
    }

    rootGroup.add(mergedObj);
    afterCount -= bucket.items.length - 1;
  }

  // Remove grupos contêineres que ficaram vazios após a fusão para acelerar travessias futuras
  const pruneEmptyGroups = (node: THREE.Object3D): boolean => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const ch = node.children[i];
      if (defaultShouldSkipSubtree(ch) || skipFn?.(ch)) continue;
      if (ch.constructor === THREE.Group && pruneEmptyGroups(ch)) {
        node.remove(ch);
      }
    }
    return node !== rootGroup && node.children.length === 0;
  };
  pruneEmptyGroups(rootGroup);

  return { beforeCount, afterCount };
}

/**
 * Congela matrizes locais (`matrixAutoUpdate = false`) em descendentes estáticos
 * após atualizar a hierarquia, evitando recomposição de `Matrix4` por frame.
 * Subárvores dinâmicas (`defaultShouldSkipSubtree` ou `shouldSkipSubtree`) permanecem mutáveis.
 */
export function freezeStaticSubtreeMatrices(
  root: THREE.Object3D,
  keepRootDynamic = true,
  shouldSkipSubtree?: (obj: THREE.Object3D) => boolean,
): void {
  root.updateMatrixWorld(true);

  const walk = (node: THREE.Object3D): boolean => {
    if (node !== root && (defaultShouldSkipSubtree(node) || shouldSkipSubtree?.(node))) {
      return true;
    }

    let hasDynamicChild = false;
    for (const child of node.children) {
      if (walk(child)) {
        hasDynamicChild = true;
      }
    }

    if (node === root) {
      if (!keepRootDynamic && !hasDynamicChild) {
        node.matrixAutoUpdate = false;
        node.matrixWorldAutoUpdate = false;
      }
    } else {
      node.matrixAutoUpdate = false;
      if (!keepRootDynamic && !hasDynamicChild) {
        node.matrixWorldAutoUpdate = false;
      }
    }

    return hasDynamicChild;
  };

  walk(root);
}

/**
 * Strips hidden rear/bottom triangles facing into unviewed background limbo
 * ("casca frontal") so GPU vertex & fragment shaders never process back faces
 * of corridor houses, favelas, skyscrapers, condos, or sidewalks.
 */
export function stripHiddenCorridorFacesFromGeometry(
  geo: THREE.BufferGeometry,
  cullDirs: ReadonlyArray<readonly [number, number, number]>,
  threshold = 0.72,
  useVertexNormal = false,
): { removedTriangles: number; keptTriangles: number } {
  const posAttr = geo.getAttribute('position');
  if (!posAttr || cullDirs.length === 0) {
    return { removedTriangles: 0, keptTriangles: 0 };
  }

  const normDirs: Array<[number, number, number]> = [];
  for (let d = 0; d < cullDirs.length; d++) {
    const [dx, dy, dz] = cullDirs[d];
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-5) {
      normDirs.push([dx / len, dy / len, dz / len]);
    }
  }
  if (normDirs.length === 0) {
    return { removedTriangles: 0, keptTriangles: 0 };
  }

  const idxAttr = geo.getIndex();
  const normAttr = geo.getAttribute('normal');
  const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
  if (triCount === 0) {
    return { removedTriangles: 0, keptTriangles: 0 };
  }

  const keptIndices: number[] = [];
  let removedTriangles = 0;

  for (let t = 0; t < triCount; t++) {
    const base = t * 3;
    const i0 = idxAttr ? idxAttr.getX(base) : base;
    const i1 = idxAttr ? idxAttr.getX(base + 1) : base + 1;
    const i2 = idxAttr ? idxAttr.getX(base + 2) : base + 2;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let hasNorm = false;

    if (useVertexNormal && normAttr) {
      nx = normAttr.getX(i0) + normAttr.getX(i1) + normAttr.getX(i2);
      ny = normAttr.getY(i0) + normAttr.getY(i1) + normAttr.getY(i2);
      nz = normAttr.getZ(i0) + normAttr.getZ(i1) + normAttr.getZ(i2);
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-5) {
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
        hasNorm = true;
      }
    }

    if (!hasNorm) {
      const ax = posAttr.getX(i0);
      const ay = posAttr.getY(i0);
      const az = posAttr.getZ(i0);
      const abx = posAttr.getX(i1) - ax;
      const aby = posAttr.getY(i1) - ay;
      const abz = posAttr.getZ(i1) - az;
      const acx = posAttr.getX(i2) - ax;
      const acy = posAttr.getY(i2) - ay;
      const acz = posAttr.getZ(i2) - az;
      nx = aby * acz - abz * acy;
      ny = abz * acx - abx * acz;
      nz = abx * acy - aby * acx;
      const fLen = Math.hypot(nx, ny, nz);
      if (fLen > 1e-6) {
        nx /= fLen;
        ny /= fLen;
        nz /= fLen;
        hasNorm = true;
      } else if (normAttr) {
        nx = normAttr.getX(i0) + normAttr.getX(i1) + normAttr.getX(i2);
        ny = normAttr.getY(i0) + normAttr.getY(i1) + normAttr.getY(i2);
        nz = normAttr.getZ(i0) + normAttr.getZ(i1) + normAttr.getZ(i2);
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 1e-5) {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
          hasNorm = true;
        }
      }
    }

    let culled = false;
    if (hasNorm) {
      for (let d = 0; d < normDirs.length; d++) {
        const [dx, dy, dz] = normDirs[d];
        if (nx * dx + ny * dy + nz * dz >= threshold) {
          culled = true;
          break;
        }
      }
    }

    if (culled) {
      removedTriangles++;
    } else {
      keptIndices.push(i0, i1, i2);
    }
  }

  if (removedTriangles > 0) {
    const typed =
      posAttr.count > 65535
        ? new Uint32Array(keptIndices)
        : new Uint16Array(keptIndices);
    geo.setIndex(new THREE.BufferAttribute(typed, 1));
    geo.computeBoundingSphere();
  }

  return {
    removedTriangles,
    keptTriangles: triCount - removedTriangles,
  };
}

/**
 * Applies `stripHiddenCorridorFacesFromGeometry` to every owned/batch-merged Mesh in `root`.
 * Leaves shared template geometries and LineSegments creases untouched.
 */
export function stripHiddenCorridorFacesFromGroup(
  root: THREE.Object3D,
  cullDirs: ReadonlyArray<readonly [number, number, number]>,
  threshold = 0.72,
  includeUnbatched = false,
): { removedTriangles: number; keptTriangles: number } {
  let removedTriangles = 0;
  let keptTriangles = 0;

  root.traverse((obj) => {
    if (
      !(obj instanceof THREE.Mesh) ||
      obj instanceof THREE.InstancedMesh ||
      obj instanceof THREE.LineSegments
    ) {
      return;
    }
    if (
      !includeUnbatched &&
      !obj.userData?.isBatchMergedMesh &&
      !obj.userData?.ownStrippableGeometry
    ) {
      return;
    }
    if (!obj.geometry) return;

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const isBackSide =
      Boolean(obj.userData?.isOutlineMesh || obj.userData?.isCartoonOutline) ||
      Boolean(mat && mat.side === THREE.BackSide);
    const res = stripHiddenCorridorFacesFromGeometry(obj.geometry, cullDirs, threshold, isBackSide);
    removedTriangles += res.removedTriangles;
    keptTriangles += res.keptTriangles;
  });

  return { removedTriangles, keptTriangles };
}
