// Everything tfjs the label model needs, behind one module so label-classifier.web.ts can import() it as a single
// lazy chunk (four separate import() calls let Metro hoist tfjs-core into the eagerly loaded common bundle)
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';

export * as tf from '@tensorflow/tfjs-core';
export { loadLayersModel } from '@tensorflow/tfjs-layers';
