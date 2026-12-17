import { isHealthyClassName } from './diseaseKnowledgeBase';
import { preprocessImageToTensor } from './imagePreprocessor';
import { runModelSoftmaxInference } from './tfModelManager';
import type {
  ClassProbability,
  CropHealthResult,
  HealthCategory,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';

function mapLabelToHealthCategory(
  label: string,
  confidencePct: number,
  threshold: number
): HealthCategory {
  if (confidencePct < threshold) return 'Uncertain';
  const norm = label.trim().toLowerCase();
  if (norm === 'uncertain' || norm.includes('unknown') || norm.includes('ambiguous')) {
    return 'Uncertain';
  }
  if (isHealthyClassName(label)) {
    return 'Healthy';
  }
  return 'Diseased';
}

export async function analyzeCropHealthImages(
  images: UploadedImageItem[],
  modelConfig: ImageModelConfig
): Promise<CropHealthResult[]> {
  if (modelConfig.status !== 'ready' || modelConfig.labels.length === 0) {
    throw new Error(
      'Crop Health model is not loaded. Configure a trained TensorFlow.js / Keras image classifier before analyzing crop health.'
    );
  }

  const results: CropHealthResult[] = [];

  for (const image of images) {
    const { tensor, info } = await preprocessImageToTensor(
      image.previewUrl,
      modelConfig.inputWidth,
      modelConfig.inputHeight,
      modelConfig.normalization
    );

    try {
      const { probabilities, inferenceTimeMs } = await runModelSoftmaxInference(
        'crop_health',
        tensor
      );

      const paired: ClassProbability[] = modelConfig.labels
        .map((label, idx) => ({
          label,
          confidencePct: Math.round((probabilities[idx] ?? 0) * 1000) / 10,
        }))
        .sort((a, b) => b.confidencePct - a.confidencePct);

      const top = paired[0] ?? { label: 'Uncertain', confidencePct: 0 };
      const healthStatus = mapLabelToHealthCategory(
        top.label,
        top.confidencePct,
        modelConfig.confidenceThreshold
      );

      results.push({
        imageId: image.id,
        fileName: image.fileName,
        previewUrl: image.previewUrl,
        healthStatus,
        rawPredictedLabel: top.label,
        confidencePct: top.confidencePct,
        topPredictions: paired.slice(0, 5),
        preprocessing: info,
        inferenceTimeMs,
        analyzedAt: new Date().toISOString(),
      });
    } finally {
      tensor.dispose();
    }
  }

  return results;
}
