import * as tf from '@tensorflow/tfjs';
import type { ImageModelConfig, ImageModelKind, NormalizationMode } from '../types/agriculture';

export const INITIAL_TARGET_CROPS = [
  'Rice',
  'Ragi',
  'Wheat',
  'Maize',
  'Tomato',
  'Potato',
  'Cotton',
  'Sugarcane',
  'Groundnut',
  'Chilli',
] as const;

export const DEFAULT_IMAGE_MODEL_CONFIGS: Record<ImageModelKind, ImageModelConfig> = {
  crop_identification: {
    kind: 'crop_identification',
    architecture: 'MobileNetV2',
    status: 'unconfigured',
    sourceType: 'none',
    modelName: 'No trained model loaded',
    inputWidth: 224,
    inputHeight: 224,
    normalization: '-1_1',
    confidenceThreshold: 55,
    labels: [],
  },
  disease_detection: {
    kind: 'disease_detection',
    architecture: 'MobileNetV2',
    status: 'unconfigured',
    sourceType: 'none',
    modelName: 'No trained model loaded',
    inputWidth: 224,
    inputHeight: 224,
    normalization: '-1_1',
    confidenceThreshold: 60,
    labels: [],
  },
  crop_health: {
    kind: 'crop_health',
    architecture: 'Custom CNN',
    status: 'unconfigured',
    sourceType: 'none',
    modelName: 'No trained model loaded',
    inputWidth: 224,
    inputHeight: 224,
    normalization: '0_1',
    confidenceThreshold: 60,
    labels: [],
  },
};

type LoadedTFModel = tf.LayersModel | tf.GraphModel;

const loadedModels = new Map<ImageModelKind, LoadedTFModel>();

function isLayersModel(model: LoadedTFModel): model is tf.LayersModel {
  return 'outputs' in model && Array.isArray(model.outputs);
}

function inspectOutputClassCount(model: LoadedTFModel): number | undefined {
  try {
    if (isLayersModel(model)) {
      const shape = model.outputs[0]?.shape;
      if (shape && shape.length >= 2) {
        const last = shape[shape.length - 1];
        return typeof last === 'number' ? last : undefined;
      }
    } else if ('outputNodes' in model && model.outputs) {
      const first = model.outputs[0] as
        | { tensorShape?: { dim?: Array<{ size?: string | number }> }; shape?: number[] }
        | undefined;
      const dims = first?.tensorShape?.dim;
      if (dims && dims.length > 0) {
        const lastSize = Number(dims[dims.length - 1].size);
        return Number.isFinite(lastSize) && lastSize > 0 ? lastSize : undefined;
      }
      if (Array.isArray(first?.shape) && first.shape.length > 0) {
        const last = first.shape[first.shape.length - 1];
        return typeof last === 'number' && last > 0 ? last : undefined;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function inspectInputDimensions(model: LoadedTFModel): { width: number; height: number } | null {
  try {
    if (isLayersModel(model)) {
      const shape = model.inputs[0]?.shape;
      if (shape && shape.length === 4) {
        const h = shape[1];
        const w = shape[2];
        if (typeof h === 'number' && typeof w === 'number' && h > 0 && w > 0) {
          return { height: h, width: w };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function loadTFModelFromUrl(url: string): Promise<LoadedTFModel> {
  try {
    return await tf.loadLayersModel(url);
  } catch {
    return await tf.loadGraphModel(url);
  }
}

async function loadTFModelFromFiles(files: File[]): Promise<LoadedTFModel> {
  const jsonFile = files.find((f) => f.name.toLowerCase().endsWith('.json') && !f.name.toLowerCase().includes('labels'));
  if (!jsonFile) {
    throw new Error('Model upload must include a TensorFlow.js model.json topology file.');
  }
  const binFiles = files.filter((f) => f.name.toLowerCase().endsWith('.bin'));
  if (binFiles.length === 0) {
    throw new Error('Model upload must include the binary weight shard (.bin) files referenced by model.json.');
  }
  const orderedFiles = [jsonFile, ...binFiles];
  try {
    return await tf.loadLayersModel(tf.io.browserFiles(orderedFiles));
  } catch {
    return await tf.loadGraphModel(tf.io.browserFiles(orderedFiles));
  }
}

export function getLoadedTFModel(kind: ImageModelKind): LoadedTFModel | null {
  return loadedModels.get(kind) ?? null;
}

export function registerRuntimeModel(
  kind: ImageModelKind,
  model: tf.LayersModel | tf.GraphModel,
  config: ImageModelConfig
): ImageModelConfig {
  const existing = loadedModels.get(kind);
  if (existing && existing !== model) {
    try {
      existing.dispose();
    } catch {
      // Ignore disposal issues
    }
  }
  loadedModels.set(kind, model);
  return config;
}

export function unloadTFModel(kind: ImageModelKind): ImageModelConfig {
  const existing = loadedModels.get(kind);
  if (existing) {
    try {
      existing.dispose();
    } catch {
      // Ignore disposal issues
    }
    loadedModels.delete(kind);
  }
  return { ...DEFAULT_IMAGE_MODEL_CONFIGS[kind] };
}

export async function configureModelFromBrowserFiles(
  kind: ImageModelKind,
  files: File[],
  labels: string[],
  options: {
    architecture: 'MobileNetV2' | 'Custom CNN';
    normalization: NormalizationMode;
    confidenceThreshold: number;
    inputWidth?: number;
    inputHeight?: number;
  }
): Promise<ImageModelConfig> {
  const cleanLabels = labels.map((l) => l.trim()).filter(Boolean);
  if (cleanLabels.length < 2) {
    throw new Error('Provide at least 2 trained class labels matching the model output layer.');
  }

  const prev = loadedModels.get(kind);
  if (prev) {
    try {
      prev.dispose();
    } catch {
      // Ignore
    }
    loadedModels.delete(kind);
  }

  const model = await loadTFModelFromFiles(files);
  const outputCount = inspectOutputClassCount(model);

  if (outputCount !== undefined && outputCount !== cleanLabels.length) {
    model.dispose();
    throw new Error(
      `Label count mismatch: the loaded model outputs ${outputCount} classes, but ${cleanLabels.length} labels were provided.`
    );
  }

  const detectedDims = inspectInputDimensions(model);
  const modelJsonFile = files.find((f) => f.name.toLowerCase().endsWith('.json') && !f.name.toLowerCase().includes('labels'));

  loadedModels.set(kind, model);

  return {
    kind,
    architecture: options.architecture,
    status: 'ready',
    sourceType: 'local_files',
    modelName: modelJsonFile ? modelJsonFile.name : 'Uploaded TFJS Model',
    inputWidth: detectedDims?.width ?? options.inputWidth ?? 224,
    inputHeight: detectedDims?.height ?? options.inputHeight ?? 224,
    normalization: options.normalization,
    confidenceThreshold: options.confidenceThreshold,
    labels: cleanLabels,
    outputShapeCount: outputCount ?? cleanLabels.length,
    loadedAt: new Date().toISOString(),
  };
}

export async function configureModelFromUrl(
  kind: ImageModelKind,
  modelUrl: string,
  labels: string[],
  options: {
    architecture: 'MobileNetV2' | 'Custom CNN';
    normalization: NormalizationMode;
    confidenceThreshold: number;
    inputWidth?: number;
    inputHeight?: number;
    sourceType?: 'url' | 'server_hosted';
  }
): Promise<ImageModelConfig> {
  const trimmedUrl = modelUrl.trim();
  if (!trimmedUrl) {
    throw new Error('Enter a valid TensorFlow.js model.json URL.');
  }

  const cleanLabels = labels.map((l) => l.trim()).filter(Boolean);
  if (cleanLabels.length < 2) {
    throw new Error('Provide at least 2 trained class labels matching the model output layer.');
  }

  const prev = loadedModels.get(kind);
  if (prev) {
    try {
      prev.dispose();
    } catch {
      // Ignore
    }
    loadedModels.delete(kind);
  }

  const model = await loadTFModelFromUrl(trimmedUrl);
  const outputCount = inspectOutputClassCount(model);

  if (outputCount !== undefined && outputCount !== cleanLabels.length) {
    model.dispose();
    throw new Error(
      `Label count mismatch: the loaded model outputs ${outputCount} classes, but ${cleanLabels.length} labels were provided.`
    );
  }

  const detectedDims = inspectInputDimensions(model);
  loadedModels.set(kind, model);

  return {
    kind,
    architecture: options.architecture,
    status: 'ready',
    sourceType: options.sourceType ?? 'url',
    modelName: trimmedUrl.split('/').slice(-2).join('/') || 'Remote TFJS Model',
    modelUrl: trimmedUrl,
    inputWidth: detectedDims?.width ?? options.inputWidth ?? 224,
    inputHeight: detectedDims?.height ?? options.inputHeight ?? 224,
    normalization: options.normalization,
    confidenceThreshold: options.confidenceThreshold,
    labels: cleanLabels,
    outputShapeCount: outputCount ?? cleanLabels.length,
    loadedAt: new Date().toISOString(),
  };
}

export async function runModelSoftmaxInference(
  kind: ImageModelKind,
  inputTensor: tf.Tensor4D
): Promise<{ probabilities: number[]; inferenceTimeMs: number }> {
  const model = loadedModels.get(kind);
  if (!model) {
    throw new Error(
      'No trained TensorFlow/Keras model is currently loaded for this task. Configure a trained model first.'
    );
  }

  const t0 = performance.now();
  const outputTensor = model.predict(inputTensor) as tf.Tensor | tf.Tensor[];
  const mainTensor = Array.isArray(outputTensor) ? outputTensor[0] : outputTensor;
  const rawValues = Array.from(await mainTensor.data());

  if (Array.isArray(outputTensor)) {
    outputTensor.forEach((t) => t.dispose());
  } else {
    outputTensor.dispose();
  }

  // If output is logits (outside [0,1] or sum != 1), apply softmax
  const sum = rawValues.reduce((a, b) => a + b, 0);
  const allBetween0And1 = rawValues.every((v) => v >= -1e-4 && v <= 1.0001);

  let probabilities: number[];
  if (allBetween0And1 && Math.abs(sum - 1.0) < 0.05) {
    probabilities = rawValues.map((v) => Math.max(0, v));
  } else {
    const maxLogit = Math.max(...rawValues);
    const exps = rawValues.map((v) => Math.exp(v - maxLogit));
    const expSum = exps.reduce((a, b) => a + b, 0);
    probabilities = exps.map((e) => e / expSum);
  }

  const inferenceTimeMs = Math.round((performance.now() - t0) * 10) / 10;
  return { probabilities, inferenceTimeMs };
}

export function getTargetCropCoverage(loadedLabels: string[]): Array<{
  crop: string;
  supported: boolean;
}> {
  const normalizedLoaded = loadedLabels.map((l) => l.trim().toLowerCase());
  return INITIAL_TARGET_CROPS.map((crop) => {
    const lower = crop.toLowerCase();
    const supported = normalizedLoaded.some(
      (lbl) => lbl === lower || lbl.includes(lower)
    );
    return { crop, supported };
  });
}

export async function checkServerPredeployedModels(): Promise<
  Array<{
    kind: ImageModelKind;
    modelUrl: string;
    labels: string[];
  }>
> {
  try {
    const res = await fetch('/api/models/status');
    if (!res.ok) return [];
    const data = await res.json();
    const slotToKind: Record<string, ImageModelKind> = {
      'crop-identification': 'crop_identification',
      'disease-detection': 'disease_detection',
      'crop-health': 'crop_health',
    };
    const found: Array<{ kind: ImageModelKind; modelUrl: string; labels: string[] }> = [];
    for (const slot of data.slots ?? []) {
      if (slot.available && slot.modelUrl && Array.isArray(slot.labels) && slot.labels.length >= 2) {
        const kind = slotToKind[slot.slot];
        if (kind) {
          found.push({ kind, modelUrl: slot.modelUrl, labels: slot.labels });
        }
      }
    }
    return found;
  } catch {
    return [];
  }
}
