import * as tf from '@tensorflow/tfjs';
import type { ImageModelConfig, ImageModelKind, UploadedImageItem } from '../types/agriculture';

export interface TrainingClassBucket {
  id: string;
  label: string;
  images: UploadedImageItem[];
}

export interface EpochMetric {
  epoch: number;
  loss: number;
  accuracy: number;
}

export interface BrowserTrainedModelResult {
  model: tf.LayersModel;
  config: ImageModelConfig;
  history: EpochMetric[];
  sampleCount: number;
  finalAccuracyPct: number;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode training image.'));
    img.src = src;
  });
}

async function extractAugmentedTensorsFromImage(
  previewUrl: string,
  inputSize: number
): Promise<Float32Array[]> {
  const img = await loadHtmlImage(previewUrl);
  const canvas = document.createElement('canvas');
  canvas.width = inputSize;
  canvas.height = inputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const crops: Array<[number, number, number, number, boolean, string]> = [
    [0, 0, 1, 1, false, 'none'],
    [0.06, 0.06, 0.88, 0.88, false, 'none'],
    [0, 0, 1, 1, true, 'brightness(1.06)'],
    [0.08, 0.0, 0.86, 0.86, false, 'contrast(1.06)'],
    [0.0, 0.08, 0.86, 0.86, true, 'brightness(0.94)'],
    [0.1, 0.1, 0.8, 0.8, false, 'none'],
  ];

  const patches: Float32Array[] = [];
  for (const [cx, cy, cw, ch, flipX, filter] of crops) {
    ctx.save();
    ctx.clearRect(0, 0, inputSize, inputSize);
    ctx.filter = filter;
    if (flipX) {
      ctx.translate(inputSize, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      img,
      img.naturalWidth * cx,
      img.naturalHeight * cy,
      img.naturalWidth * cw,
      img.naturalHeight * ch,
      0,
      0,
      inputSize,
      inputSize
    );
    ctx.restore();

    const data = ctx.getImageData(0, 0, inputSize, inputSize).data;
    const arr = new Float32Array(inputSize * inputSize * 3);
    for (let i = 0, p = 0; i < data.length; i += 4, p += 3) {
      arr[p] = data[i] / 255.0;
      arr[p + 1] = data[i + 1] / 255.0;
      arr[p + 2] = data[i + 2] / 255.0;
    }
    patches.push(arr);
  }
  return patches;
}

export async function trainCustomCnnInBrowser(
  kind: ImageModelKind,
  buckets: TrainingClassBucket[],
  options: {
    inputSize?: number;
    epochs?: number;
    confidenceThreshold?: number;
    onEpoch?: (metric: EpochMetric) => void;
  } = {}
): Promise<BrowserTrainedModelResult> {
  const validBuckets = buckets.filter((b) => b.label.trim().length > 0 && b.images.length > 0);
  if (validBuckets.length < 2) {
    throw new Error('Provide at least 2 classes with at least 1 training image each.');
  }

  const inputSize = options.inputSize ?? 32;
  const epochs = options.epochs ?? 18;
  const labels = validBuckets.map((b) => b.label.trim());

  const xPatches: Float32Array[] = [];
  const yLabels: number[] = [];

  for (let cIdx = 0; cIdx < validBuckets.length; cIdx++) {
    for (const img of validBuckets[cIdx].images) {
      const augmented = await extractAugmentedTensorsFromImage(img.previewUrl, inputSize);
      for (const patch of augmented) {
        xPatches.push(patch);
        yLabels.push(cIdx);
      }
    }
  }

  const n = xPatches.length;
  const patchLen = inputSize * inputSize * 3;
  const indices = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const flatX = new Float32Array(n * patchLen);
  const flatY = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const src = indices[i];
    flatX.set(xPatches[src], i * patchLen);
    flatY[i] = yLabels[src];
  }

  const xs = tf.tensor4d(flatX, [n, inputSize, inputSize, 3]);
  const ys = tf.oneHot(tf.tensor1d(flatY, 'int32'), labels.length);

  const model = tf.sequential();
  model.add(
    tf.layers.conv2d({
      inputShape: [inputSize, inputSize, 3],
      filters: 8,
      kernelSize: 3,
      padding: 'same',
      activation: 'relu',
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 2, strides: 2 }));
  model.add(
    tf.layers.conv2d({
      filters: 12,
      kernelSize: 3,
      padding: 'same',
      activation: 'relu',
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 4, strides: 4 }));
  model.add(tf.layers.flatten());
  model.add(tf.layers.dense({ units: 24, activation: 'relu' }));
  model.add(tf.layers.dense({ units: labels.length, activation: 'softmax' }));

  model.compile({
    optimizer: tf.train.adam(0.008),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });

  const history: EpochMetric[] = [];

  try {
    await model.fit(xs, ys, {
      epochs,
      batchSize: Math.min(8, n),
      shuffle: true,
      callbacks: {
        onEpochEnd: (epoch, logs) => {
          const acc = Number(logs?.acc ?? logs?.accuracy ?? 0);
          const loss = Number(logs?.loss ?? 0);
          const item: EpochMetric = {
            epoch: epoch + 1,
            loss: Math.round(loss * 10000) / 10000,
            accuracy: Math.round(acc * 1000) / 10,
          };
          history.push(item);
          options.onEpoch?.(item);
        },
      },
    });
  } finally {
    xs.dispose();
    ys.dispose();
  }

  const finalAccuracyPct = history[history.length - 1]?.accuracy ?? 0;

  const config: ImageModelConfig = {
    kind,
    architecture: 'Custom CNN',
    status: 'ready',
    sourceType: 'local_files',
    modelName: `Browser-Trained CNN (${labels.length} classes)`,
    inputWidth: inputSize,
    inputHeight: inputSize,
    normalization: '0_1',
    confidenceThreshold: options.confidenceThreshold ?? 55,
    labels,
    outputShapeCount: labels.length,
    loadedAt: new Date().toISOString(),
  };

  return {
    model,
    config,
    history,
    sampleCount: n,
    finalAccuracyPct,
  };
}

export async function downloadTrainedModelBundle(
  model: tf.LayersModel,
  labels: string[],
  slug: string
): Promise<void> {
  await model.save(`downloads://${slug}`);
  const blob = new Blob([JSON.stringify({ labels }, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}_labels.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
