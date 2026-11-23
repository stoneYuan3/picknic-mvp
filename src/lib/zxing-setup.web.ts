// expo-camera's web scanner falls back to the barcode-detector polyfill (ZXing WebAssembly) where the browser
// has no BarcodeDetector (iOS Safari, Firefox). Serve the .wasm from our own origin instead of the jsDelivr CDN
// so scanning works offline once the service worker has cached it (public/zxing/, copied at build time).
import { setZXingModuleOverrides } from 'barcode-detector';

let configured = false;

export function configureZXing(): void {
  if (configured) return;
  configured = true;
  setZXingModuleOverrides({
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `/zxing/${path}` : prefix + path),
  });
}
