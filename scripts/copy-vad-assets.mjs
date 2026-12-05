import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')
const targetDir = join(rootDir, 'public', 'vad')

const assets = [
  {
    src: join(
      rootDir,
      'node_modules',
      '@ricky0123',
      'vad-web',
      'dist',
      'silero_vad_v5.onnx'
    ),
    dest: join(targetDir, 'silero_vad_v5.onnx'),
  },
  {
    src: join(
      rootDir,
      'node_modules',
      '@ricky0123',
      'vad-web',
      'dist',
      'silero_vad_legacy.onnx'
    ),
    dest: join(targetDir, 'silero_vad_legacy.onnx'),
  },
  {
    src: join(
      rootDir,
      'node_modules',
      '@ricky0123',
      'vad-web',
      'dist',
      'vad.worklet.bundle.min.js'
    ),
    dest: join(targetDir, 'vad.worklet.bundle.min.js'),
  },
  {
    src: join(
      rootDir,
      'node_modules',
      'onnxruntime-web',
      'dist',
      'ort-wasm-simd-threaded.mjs'
    ),
    dest: join(targetDir, 'ort-wasm-simd-threaded.mjs'),
  },
  {
    src: join(
      rootDir,
      'node_modules',
      'onnxruntime-web',
      'dist',
      'ort-wasm-simd-threaded.wasm'
    ),
    dest: join(targetDir, 'ort-wasm-simd-threaded.wasm'),
  },
]

mkdirSync(targetDir, { recursive: true })

for (const { src, dest } of assets) {
  if (!existsSync(src)) {
    throw new Error(`Missing VAD asset in node_modules: ${src}`)
  }
  copyFileSync(src, dest)
}

console.log(`Copied ${assets.length} VAD assets to public/vad/`)
