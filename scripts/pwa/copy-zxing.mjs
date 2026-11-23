// Copies the ZXing reader WebAssembly (used by expo-camera's web barcode scanner on iOS Safari/Firefox)
// into public/zxing/ so it's served from our origin and cached for offline use. Runs before the web build.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const wasm = require.resolve('zxing-wasm/reader/zxing_reader.wasm');
const outDir = join(root, 'public', 'zxing');

mkdirSync(outDir, { recursive: true });
copyFileSync(wasm, join(outDir, 'zxing_reader.wasm'));
console.log(`Copied ${wasm} -> public/zxing/zxing_reader.wasm`);
