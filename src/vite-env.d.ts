/// <reference types="vite/client" />

declare const __CARAMELO_LAN_URL__: string;

declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export type MeshoptSimplifyFlag =
    | 'LockBorder'
    | 'Sparse'
    | 'ErrorAbsolute'
    | 'Prune'
    | 'Regularize'
    | 'Permissive';

  export const MeshoptSimplifier: {
    supported: boolean;
    ready: Promise<void>;
    compactMesh: (indices: Uint32Array) => [Uint32Array, number];
    generatePositionRemap: (
      vertex_positions: Float32Array,
      vertex_positions_stride: number
    ) => Uint32Array;
    simplify: (
      indices: Uint32Array,
      vertex_positions: Float32Array,
      vertex_positions_stride: number,
      target_index_count: number,
      target_error: number,
      flags?: MeshoptSimplifyFlag[]
    ) => [Uint32Array, number];
  };
}
