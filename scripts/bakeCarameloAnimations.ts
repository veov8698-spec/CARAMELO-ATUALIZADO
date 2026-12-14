import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

// Polyfill minimal DOM globals for FBXLoader in Node
if (!(globalThis as any).window) (globalThis as any).window = globalThis;
if (!(globalThis as any).self) (globalThis as any).self = globalThis;
const makeEl = () => ({ getContext: () => null, addEventListener: () => {}, removeEventListener: () => {} });
if (!(globalThis as any).document) {
  (globalThis as any).document = { createElementNS: makeEl, createElement: makeEl };
}
if (!(globalThis as any).Image) {
  (globalThis as any).Image = class {
    addEventListener() {}
    removeEventListener() {}
  };
}
(THREE.TextureLoader.prototype as any).load = function (_u: unknown, onLoad?: (t: THREE.Texture) => void) {
  const t = new THREE.Texture();
  if (onLoad) onLoad(t);
  return t;
};

const JOINT_SOURCES: ReadonlyArray<{ name: string; bones: readonly string[] }> = [
  { name: 'hips', bones: ['DEF-spine004'] },
  { name: 'spineLower', bones: ['DEF-spine006'] },
  { name: 'spineMid', bones: ['DEF-spine007'] },
  { name: 'chest', bones: ['DEF-spine008'] },
  { name: 'neck', bones: ['DEF-spine009', 'DEF-spine010'] },
  { name: 'head', bones: ['DEF-spine011'] },
  { name: 'tail0', bones: ['DEF-spine003'] },
  { name: 'tail1', bones: ['DEF-spine002', 'DEF-spine001'] },
  { name: 'flShoulder', bones: ['DEF-shoulderL'] },
  { name: 'flArm', bones: ['DEF-front_thighL'] },
  { name: 'flForeArm', bones: ['DEF-front_shinL'] },
  { name: 'flHand', bones: ['DEF-front_footL'] },
  { name: 'frShoulder', bones: ['DEF-shoulderR'] },
  { name: 'frArm', bones: ['DEF-front_thighR'] },
  { name: 'frForeArm', bones: ['DEF-front_shinR'] },
  { name: 'frHand', bones: ['DEF-front_footR'] },
  { name: 'hlUpLeg', bones: ['DEF-thighL'] },
  { name: 'hlLeg', bones: ['DEF-shinL'] },
  { name: 'hlFoot', bones: ['DEF-footL'] },
  { name: 'hrUpLeg', bones: ['DEF-thighR'] },
  { name: 'hrLeg', bones: ['DEF-shinR'] },
  { name: 'hrFoot', bones: ['DEF-footR'] },
];

function parseFbxFile(filePath: string): THREE.Group {
  const buf = fs.readFileSync(filePath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new FBXLoader();
  return loader.parse(ab, path.dirname(filePath) + path.sep);
}

interface RefBonePose {
  restLocalQuat: THREE.Quaternion;
  invRestLocalQuat: THREE.Quaternion;
  restWorldQuat: THREE.Quaternion;
  invRestWorldQuat: THREE.Quaternion;
  restWorldPos: THREE.Vector3;
}

function main() {
  const sourceDir =
    process.argv[2] ||
    'C:\\Users\\lexke\\.gemini\\antigravity\\brain\\f7c3f967-d0a8-4498-9db0-79c1f080686a\\scratch\\animcao_caramelo';
  const refFbxPath = path.join(sourceDir, 'Mesh', 'SK_GermanShepherd_01.fbx');
  const animDir = path.join(sourceDir, 'Animations');

  // 1. Load reference bind-pose mesh and align to standardized dog space:
  //    Forward = -Z, Up = +Y, Anatomical Right = +X, Anatomical Left = -X
  const refMesh = parseFbxFile(refFbxPath);
  const refPivot = new THREE.Group();
  refPivot.rotation.y = Math.PI;
  refPivot.add(refMesh);
  refPivot.updateMatrixWorld(true);

  const refBox = new THREE.Box3().setFromObject(refPivot);
  const refHeight = Math.max(1, refBox.max.y - refBox.min.y); // ~69.82 cm

  const refBones = new Map<string, RefBonePose>();
  refMesh.traverse((obj: any) => {
    if (obj.isBone) {
      const restWorldQuat = new THREE.Quaternion();
      const restWorldPos = new THREE.Vector3();
      obj.getWorldQuaternion(restWorldQuat);
      obj.getWorldPosition(restWorldPos);
      refBones.set(obj.name, {
        restLocalQuat: obj.quaternion.clone(),
        invRestLocalQuat: obj.quaternion.clone().invert(),
        restWorldQuat,
        invRestWorldQuat: restWorldQuat.clone().invert(),
        restWorldPos,
      });
    }
  });

  const rootRef = refBones.get('DEF-spine004')!;

  const clipSpecs = [
    { key: 'runLoop', file: '1 type_Run Loop_v01.fbx', fps: 30 },
    { key: 'runLeanLeft', file: '1 type_Run Lean Left_v01.fbx', fps: 30 },
    { key: 'runLeanRight', file: '1 type_Run Lean Right_v01.fbx', fps: 30 },
    { key: 'walkLoop', file: '1 type_Walk Loop_v01.fbx', fps: 30 },
    { key: 'idleBreathing', file: '1 type_Idle Breathing_v01.fbx', fps: 30 },
  ] as const;

  const bakedClips: Record<
    string,
    {
      duration: number;
      frameCount: number;
      rootYOffsetNorm: number[];
      rootZOffsetNorm: number[];
      rootXOffsetNorm: number[];
      quats: number[]; // [frame * jointCount * 4 + joint * 4 + (0..3)]
    }
  > = {};

  for (const spec of clipSpecs) {
    const fbxPath = path.join(animDir, spec.file);
    const animGroup = parseFbxFile(fbxPath);
    const clip = animGroup.animations[0];
    if (!clip) {
      throw new Error(`No animation clip found in ${fbxPath}`);
    }

    const pivot = new THREE.Group();
    pivot.rotation.y = Math.PI;
    pivot.add(animGroup);
    pivot.updateMatrixWorld(true);

    const mixer = new THREE.AnimationMixer(animGroup);
    mixer.clipAction(clip).play();

    // Sample uniform frames over [0, duration) so frame[0] wraps cleanly after frame[N-1]
    const frameCount = Math.max(4, Math.round(clip.duration * spec.fps));
    const rootBone = animGroup.getObjectByName('DEF-spine004')!;

    const rawRootX: number[] = [];
    const rawRootY: number[] = [];
    const rawRootZ: number[] = [];
    const quats: number[] = new Array(frameCount * JOINT_SOURCES.length * 4);
    const prevQuats: THREE.Quaternion[] = JOINT_SOURCES.map(() => new THREE.Quaternion());

    for (let f = 0; f < frameCount; f++) {
      const t = (f / frameCount) * clip.duration;
      mixer.setTime(t);
      pivot.updateMatrixWorld(true);

      const rp = new THREE.Vector3();
      rootBone.getWorldPosition(rp);
      rawRootX.push((rp.x - rootRef.restWorldPos.x) / refHeight);
      rawRootY.push((rp.y - rootRef.restWorldPos.y) / refHeight);
      rawRootZ.push((rp.z - rootRef.restWorldPos.z) / refHeight);

      for (let j = 0; j < JOINT_SOURCES.length; j++) {
        const jSpec = JOINT_SOURCES[j];
        const combinedWorldDelta = new THREE.Quaternion(); // identity
        for (const boneName of jSpec.bones) {
          const animBone = animGroup.getObjectByName(boneName);
          const refPose = refBones.get(boneName);
          if (!animBone || !refPose) continue;
          // Exact local delta conjugated into standardized dog world space:
          // dQ_world = Q_restWorld * (q_restLocal^-1 * q_animLocal) * Q_restWorld^-1
          const qLocalDelta = refPose.invRestLocalQuat.clone().multiply(animBone.quaternion);
          const qWorldDelta = refPose.restWorldQuat
            .clone()
            .multiply(qLocalDelta)
            .multiply(refPose.invRestWorldQuat)
            .normalize();
          combinedWorldDelta.multiply(qWorldDelta).normalize();
        }

        // Enforce shortest-arc hemisphere continuity across consecutive frames
        if (f > 0 && combinedWorldDelta.dot(prevQuats[j]) < 0) {
          combinedWorldDelta.set(
            -combinedWorldDelta.x,
            -combinedWorldDelta.y,
            -combinedWorldDelta.z,
            -combinedWorldDelta.w
          );
        }
        prevQuats[j].copy(combinedWorldDelta);

        const base = (f * JOINT_SOURCES.length + j) * 4;
        quats[base + 0] = Number(combinedWorldDelta.x.toFixed(5));
        quats[base + 1] = Number(combinedWorldDelta.y.toFixed(5));
        quats[base + 2] = Number(combinedWorldDelta.z.toFixed(5));
        quats[base + 3] = Number(combinedWorldDelta.w.toFixed(5));
      }
    }

    // Center Z surge around mean so the dog runs in-place without drifting off its hitbox
    const meanZ = rawRootZ.reduce((a, b) => a + b, 0) / rawRootZ.length;
    const meanY = rawRootY.reduce((a, b) => a + b, 0) / rawRootY.length;
    const rootXOffsetNorm = rawRootX.map((v) => Number(v.toFixed(5)));
    // Keep relative bounce around neutral standing height (subtract constant crouch bias if negative, keep athletic bounce!)
    const rootYOffsetNorm = rawRootY.map((v) => Number((v - meanY * 0.5).toFixed(5)));
    const rootZOffsetNorm = rawRootZ.map((v) => Number((v - meanZ).toFixed(5)));

    bakedClips[spec.key] = {
      duration: Number(clip.duration.toFixed(4)),
      frameCount,
      rootXOffsetNorm,
      rootYOffsetNorm,
      rootZOffsetNorm,
      quats,
    };
    console.log(
      `Baked ${spec.key}: ${frameCount} frames (${clip.duration.toFixed(3)}s), rootY=[${Math.min(...rootYOffsetNorm).toFixed(3)}..${Math.max(...rootYOffsetNorm).toFixed(3)}]`
    );
  }

  const outPath = path.resolve('src', 'services', 'carameloRetargetClips.ts');
  const jointNamesTuple = JOINT_SOURCES.map((j) => `'${j.name}'`).join(', ');
  const content = `// Auto-generated by scripts/bakeCarameloAnimations.ts from animcao caramelo.zip FBX animations.
// Contains exact standardized dog-space (Forward=-Z, Up=+Y, Right=+X) world-delta unit quaternions
// for Zero-GC 60fps skeletal retargeting across all Caramelo 3D rigs (GLB, Mixamo & Tripo FBX).

export const CARAMELO_RETARGET_JOINTS = [
  ${jointNamesTuple},
] as const;

export type CarameloRetargetJointName = (typeof CARAMELO_RETARGET_JOINTS)[number];

export const CARAMELO_RETARGET_JOINT_COUNT = CARAMELO_RETARGET_JOINTS.length;

export interface CarameloRetargetClip {
  readonly duration: number;
  readonly frameCount: number;
  readonly rootXOffsetNorm: Float32Array;
  readonly rootYOffsetNorm: Float32Array;
  readonly rootZOffsetNorm: Float32Array;
  /** Packed unit quaternions [frame * JOINT_COUNT * 4 + jointIdx * 4 + (x, y, z, w)]. */
  readonly quats: Float32Array;
}

export type CarameloRetargetClipName =
  | 'runLoop'
  | 'runLeanLeft'
  | 'runLeanRight'
  | 'walkLoop'
  | 'idleBreathing';

export const CARAMELO_RETARGET_CLIPS: Record<CarameloRetargetClipName, CarameloRetargetClip> = {
${Object.entries(bakedClips)
  .map(
    ([key, data]) => `  ${key}: {
    duration: ${data.duration},
    frameCount: ${data.frameCount},
    rootXOffsetNorm: new Float32Array([${data.rootXOffsetNorm.join(',')}]),
    rootYOffsetNorm: new Float32Array([${data.rootYOffsetNorm.join(',')}]),
    rootZOffsetNorm: new Float32Array([${data.rootZOffsetNorm.join(',')}]),
    quats: new Float32Array([${data.quats.join(',')}]),
  },`
  )
  .join('\n')}
};
`;

  fs.writeFileSync(outPath, content, 'utf8');
  console.log(`Wrote ${outPath} (${(Buffer.byteLength(content, 'utf8') / 1024).toFixed(1)} KB)`);
}

main();
