// Put the MediaPipe WASM runtime and the face model into dist/, so
// that the extension reads them from the host it is published on and needs
// no other host (school filters often block CDNs).
//
//   dist/tasks-vision-{version}/wasm/   copied from node_modules
//   dist/models/                        downloaded once from Google
//
// Usage: node ./scripts/bundle-assets.mjs
import path from 'path';
import fs from 'fs-extra';
import {fileURLToPath} from 'url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(projectRoot, 'dist');

const MODEL_BASE_URL = 'https://storage.googleapis.com/mediapipe-models';
const MODELS = {
    'face_landmarker.task': 'face_landmarker/face_landmarker/float16/1/face_landmarker.task'
};

const tasksVisionDir = path.join(projectRoot, 'node_modules/@mediapipe/tasks-vision');
const {version} = fs.readJsonSync(path.join(tasksVisionDir, 'package.json'));

const wasmDir = path.join(distDir, `tasks-vision-${version}`, 'wasm');
fs.emptyDirSync(wasmDir);
fs.copySync(path.join(tasksVisionDir, 'wasm'), wasmDir);
console.log(`✓ Copied: dist/tasks-vision-${version}/wasm/ (${fs.readdirSync(wasmDir).length} files)`);

const modelsDir = path.join(distDir, 'models');
fs.ensureDirSync(modelsDir);
for (const [file, source] of Object.entries(MODELS)) {
    const target = path.join(modelsDir, file);
    if (fs.existsSync(target) && !process.argv.includes('--force')) {
        console.log(`- Kept: dist/models/${file}`);
        continue;
    }
    const response = await fetch(`${MODEL_BASE_URL}/${source}`);
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()));
    console.log(`✓ Downloaded: dist/models/${file}`);
}
