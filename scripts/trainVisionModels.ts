import fs from 'fs';
import path from 'path';
import * as jpeg from 'jpeg-js';
import * as tf from '@tensorflow/tfjs';

const INPUT_SIZE = 24;
const SPECIMENS_ROOT = path.resolve('public', 'assets', 'specimens');

interface DecodedImage {
  name: string;
  width: number;
  height: number;
  data: Uint8Array;
}

function loadJpeg(filePath: string): DecodedImage {
  const buf = fs.readFileSync(filePath);
  const decoded = jpeg.decode(buf, { useTArray: true });
  return {
    name: path.basename(filePath),
    width: decoded.width,
    height: decoded.height,
    data: decoded.data,
  };
}

function loadSpecimensFromDir(subDir: string): DecodedImage[] {
  const fullDir = path.join(SPECIMENS_ROOT, subDir);
  if (!fs.existsSync(fullDir)) {
    throw new Error(`Specimen directory missing: ${fullDir}`);
  }
  const files = fs
    .readdirSync(fullDir)
    .filter((f) => /\.(jpe?g)$/i.test(f))
    .sort();
  if (files.length === 0) {
    throw new Error(`No JPEG specimens found in ${fullDir}`);
  }
  return files.map((f) => loadJpeg(path.join(fullDir, f)));
}

function sampleResizedPatch(
  img: DecodedImage,
  cropXFrac: number,
  cropYFrac: number,
  cropWFrac: number,
  cropHFrac: number,
  flipX: boolean,
  brightnessScale: number,
  contrastScale: number
): Float32Array {
  const out = new Float32Array(INPUT_SIZE * INPUT_SIZE * 3);
  const startX = img.width * cropXFrac;
  const startY = img.height * cropYFrac;
  const spanW = img.width * cropWFrac;
  const spanH = img.height * cropHFrac;

  for (let y = 0; y < INPUT_SIZE; y++) {
    const srcY = Math.min(img.height - 1, Math.max(0, Math.floor(startY + (y / INPUT_SIZE) * spanH)));
    for (let x = 0; x < INPUT_SIZE; x++) {
      const normX = flipX ? 1 - x / INPUT_SIZE : x / INPUT_SIZE;
      const srcX = Math.min(img.width - 1, Math.max(0, Math.floor(startX + normX * spanW)));
      const srcIdx = (srcY * img.width + srcX) * 4;
      const dstIdx = (y * INPUT_SIZE + x) * 3;

      for (let c = 0; c < 3; c++) {
        let v = img.data[srcIdx + c] / 255.0;
        v = (v - 0.5) * contrastScale + 0.5;
        v = v * brightnessScale;
        out[dstIdx + c] = Math.min(1, Math.max(0, v));
      }
    }
  }
  return out;
}

const AUG_PRESETS: Array<[number, number, number, number, boolean, number, number]> = [
  [0.0, 0.0, 1.0, 1.0, false, 1.0, 1.0],
  [0.0, 0.0, 1.0, 1.0, true, 1.02, 1.02],
  [0.04, 0.04, 0.92, 0.92, false, 1.04, 1.02],
  [0.04, 0.04, 0.92, 0.92, true, 0.97, 1.02],
  [0.0, 0.0, 0.9, 0.9, false, 0.98, 1.04],
  [0.1, 0.1, 0.9, 0.9, true, 1.03, 0.98],
];

function generateBalancedPatchesForClass(images: DecodedImage[], targetCount: number): Float32Array[] {
  const patches: Float32Array[] = [];
  let cursor = 0;
  while (patches.length < targetCount) {
    const imgIdx = cursor % images.length;
    const augIdx = Math.floor(cursor / images.length) % AUG_PRESETS.length;
    const [cx, cy, cw, ch, flip, bright, contrast] = AUG_PRESETS[augIdx];
    patches.push(sampleResizedPatch(images[imgIdx], cx, cy, cw, ch, flip, bright, contrast));
    cursor++;
  }
  return patches;
}

function createCnnClassifier(numClasses: number): tf.Sequential {
  const model = tf.sequential();
  model.add(
    tf.layers.conv2d({
      inputShape: [INPUT_SIZE, INPUT_SIZE, 3],
      filters: 8,
      kernelSize: 3,
      padding: 'same',
      activation: 'relu',
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 3, strides: 3 }));

  model.add(
    tf.layers.conv2d({
      filters: 12,
      kernelSize: 3,
      padding: 'same',
      activation: 'relu',
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 2, strides: 2 }));

  model.add(tf.layers.flatten());
  model.add(tf.layers.dense({ units: 32, activation: 'relu' }));
  model.add(tf.layers.dense({ units: numClasses, activation: 'softmax' }));

  model.compile({
    optimizer: tf.train.adam(0.01),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });

  return model;
}

async function saveModelToDir(
  model: tf.LayersModel,
  outDir: string,
  labels: string[]
): Promise<void> {
  fs.mkdirSync(outDir, { recursive: true });

  const handler: tf.io.IOHandler = {
    save: async (artifacts: tf.io.ModelArtifacts) => {
      const weightsManifest: tf.io.WeightsManifestConfig = [
        {
          paths: ['weights.bin'],
          weights: artifacts.weightSpecs ?? [],
        },
      ];

      const modelJson = {
        format: artifacts.format ?? 'layers-model',
        generatedBy: artifacts.generatedBy ?? 'TensorFlow.js tfjs-layers',
        convertedBy: 'CropYield AI Multi-Crop Trainer',
        modelTopology: artifacts.modelTopology,
        weightsManifest,
      };

      fs.writeFileSync(path.join(outDir, 'model.json'), JSON.stringify(modelJson, null, 2));

      if (artifacts.weightData) {
        const rawBytes = Array.isArray(artifacts.weightData)
          ? Buffer.concat(artifacts.weightData.map((ab) => Buffer.from(ab)))
          : Buffer.from(artifacts.weightData);
        fs.writeFileSync(path.join(outDir, 'weights.bin'), rawBytes);
      }

      return {
        modelArtifactsInfo: {
          dateSaved: new Date(),
          modelTopologyType: 'JSON',
        },
      };
    },
  };

  await model.save(handler);
  fs.writeFileSync(path.join(outDir, 'labels.json'), JSON.stringify({ labels }, null, 2));
}

async function trainAndSaveTask(
  taskName: string,
  outDir: string,
  classImages: Array<{ label: string; images: DecodedImage[] }>,
  patchesPerClass: number,
  epochs: number
) {
  const t0 = Date.now();
  const labels = classImages.map((c) => c.label);
  const xList: Float32Array[] = [];
  const yList: number[] = [];

  classImages.forEach((cls, classIdx) => {
    const patches = generateBalancedPatchesForClass(cls.images, patchesPerClass);
    for (const p of patches) {
      xList.push(p);
      yList.push(classIdx);
    }
  });

  const n = xList.length;
  const patchLen = INPUT_SIZE * INPUT_SIZE * 3;
  const flatX = new Float32Array(n * patchLen);
  for (let i = 0; i < n; i++) {
    flatX.set(xList[i], i * patchLen);
  }

  const indices = Array.from({ length: n }, (_, i) => i);
  let seed = 4242;
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const shuffledX = new Float32Array(n * patchLen);
  const shuffledY = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const srcIdx = indices[i];
    shuffledX.set(flatX.subarray(srcIdx * patchLen, (srcIdx + 1) * patchLen), i * patchLen);
    shuffledY[i] = yList[srcIdx];
  }

  const xs = tf.tensor4d(shuffledX, [n, INPUT_SIZE, INPUT_SIZE, 3]);
  const ys = tf.oneHot(tf.tensor1d(shuffledY, 'int32'), labels.length);

  const model = createCnnClassifier(labels.length);
  const history = await model.fit(xs, ys, {
    epochs,
    batchSize: 16,
    validationSplit: 0.15,
    shuffle: true,
    verbose: 0,
  });

  const accHist = (history.history.acc ?? history.history.accuracy ?? []) as number[];
  const valAccHist = (history.history.val_acc ?? history.history.val_accuracy ?? []) as number[];
  const finalAcc = accHist[accHist.length - 1] ?? 0;
  const finalValAcc = valAccHist[valAccHist.length - 1] ?? 0;

  await saveModelToDir(model, outDir, labels);

  console.log(
    `[${taskName}] Trained ${labels.length} classes on ${n} patches (${patchesPerClass}/cls) in ${((Date.now() - t0) / 1000).toFixed(1)}s -> trainAcc=${(finalAcc * 100).toFixed(1)}%, valAcc=${(finalValAcc * 100).toFixed(1)}%`
  );

  let correct = 0;
  let total = 0;
  for (const cls of classImages) {
    let clsCorrect = 0;
    for (const img of cls.images) {
      const fullFrame = sampleResizedPatch(img, 0, 0, 1, 1, false, 1, 1);
      const t = tf.tensor4d(fullFrame, [1, INPUT_SIZE, INPUT_SIZE, 3]);
      const pred = model.predict(t) as tf.Tensor;
      const probs = Array.from(await pred.data());
      const topIdx = probs.indexOf(Math.max(...probs));
      const predicted = labels[topIdx];
      if (predicted === cls.label) {
        correct++;
        clsCorrect++;
      }
      total++;
      t.dispose();
      pred.dispose();
    }
    console.log(`  Class "${cls.label}": ${clsCorrect}/${cls.images.length} base specimens correct`);
  }
  console.log(
    `  Overall full-specimen eval: ${correct}/${total} (${((correct / total) * 100).toFixed(1)}%)`
  );

  xs.dispose();
  ys.dispose();
  model.dispose();
}

async function main() {
  const target = (process.argv[2] ?? 'all').toLowerCase();
  await tf.setBackend('cpu');
  await tf.ready();

  if (target === 'all' || target === 'crop-identification') {
    await trainAndSaveTask(
      'Crop Identification',
      path.resolve('public', 'models', 'crop-identification'),
      [
        { label: 'Rice', images: loadSpecimensFromDir('crop_rice') },
        { label: 'Ragi', images: loadSpecimensFromDir('crop_ragi') },
        { label: 'Wheat', images: loadSpecimensFromDir('crop_wheat') },
        { label: 'Maize', images: loadSpecimensFromDir('crop_maize') },
        { label: 'Tomato', images: loadSpecimensFromDir('crop_tomato') },
        { label: 'Potato', images: loadSpecimensFromDir('crop_potato') },
        { label: 'Cotton', images: loadSpecimensFromDir('crop_cotton') },
        { label: 'Sugarcane', images: loadSpecimensFromDir('crop_sugarcane') },
        { label: 'Groundnut', images: loadSpecimensFromDir('crop_groundnut') },
        { label: 'Chilli', images: loadSpecimensFromDir('crop_chilli') },
      ],
      14,
      20
    );
  }

  if (target === 'all' || target === 'disease-detection') {
    await trainAndSaveTask(
      'Disease Detection',
      path.resolve('public', 'models', 'disease-detection'),
      [
        { label: 'Healthy', images: loadSpecimensFromDir('disease_Healthy') },
        { label: 'Rice_Blast', images: loadSpecimensFromDir('disease_Rice_Blast') },
        { label: 'Bacterial_Leaf_Blight', images: loadSpecimensFromDir('disease_Bacterial_Leaf_Blight') },
        { label: 'Brown_Spot', images: loadSpecimensFromDir('disease_Brown_Spot') },
        { label: 'Early_Blight', images: loadSpecimensFromDir('disease_Early_Blight') },
        { label: 'Late_Blight', images: loadSpecimensFromDir('disease_Late_Blight') },
        { label: 'Leaf_Rust', images: loadSpecimensFromDir('disease_Leaf_Rust') },
        { label: 'Tikka_Leaf_Spot', images: loadSpecimensFromDir('disease_Tikka_Leaf_Spot') },
        { label: 'Ragi_Blast', images: loadSpecimensFromDir('disease_Ragi_Blast') },
        { label: 'Cercospora_Leaf_Spot', images: loadSpecimensFromDir('disease_Cercospora_Leaf_Spot') },
        { label: 'Powdery_Mildew', images: loadSpecimensFromDir('disease_Powdery_Mildew') },
      ],
      14,
      26
    );
  }

  if (target === 'all' || target === 'crop-health') {
    await trainAndSaveTask(
      'Crop Health',
      path.resolve('public', 'models', 'crop-health'),
      [
        { label: 'Healthy', images: loadSpecimensFromDir('health_Healthy') },
        { label: 'Diseased', images: loadSpecimensFromDir('health_Diseased') },
      ],
      36,
      18
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
