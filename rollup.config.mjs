import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';

const input = 'src/index.ts';

const plugins = [
  resolve(),
  commonjs(),
  typescript({
    tsconfig: './tsconfig.build.json',
    declaration: true,
    declarationDir: './dist/types',
  }),
];

export default [
  // ESM and CJS builds leave face-api.js external so it is loaded on demand:
  // consumers who never call detectFaces never ship or download TensorFlow.js.
  {
    input,
    external: ['face-api.js'],
    output: [
      {
        file: 'dist/index.js',
        format: 'cjs',
        sourcemap: true,
      },
      {
        file: 'dist/index.esm.js',
        format: 'es',
        sourcemap: true,
      },
    ],
    plugins,
  },
  // UMD builds inline the dynamic import: a <script> tag has no module
  // resolver, so the face detection chunk cannot be fetched separately.
  {
    input,
    output: [
      {
        file: 'dist/index.umd.js',
        format: 'umd',
        name: 'VideoIntel',
        sourcemap: true,
        inlineDynamicImports: true,
      },
      {
        file: 'dist/index.min.js',
        format: 'umd',
        name: 'VideoIntel',
        sourcemap: true,
        inlineDynamicImports: true,
        plugins: [terser()],
      },
    ],
    plugins: [
      resolve(),
      commonjs(),
      typescript({
        tsconfig: './tsconfig.build.json',
        declaration: false,
        declarationMap: false,
      }),
    ],
  },
];
