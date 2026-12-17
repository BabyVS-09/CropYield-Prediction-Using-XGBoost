import { isHealthyClassName, lookupDiseaseKnowledge } from './diseaseKnowledgeBase';
import { preprocessImageToTensor } from './imagePreprocessor';
import { runModelSoftmaxInference } from './tfModelManager';
import type {
  ClassProbability,
  DiseaseDetectionResult,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';

export async function detectCropDiseases(
  images: UploadedImageItem[],
  modelConfig: ImageModelConfig
): Promise<DiseaseDetectionResult[]> {
  if (modelConfig.status !== 'ready' || modelConfig.labels.length === 0) {
    throw new Error(
      'Disease Detection model is not loaded. Supply a trained TensorFlow.js / Keras CNN or MobileNetV2 leaf disease model before running analysis.'
    );
  }

  const results: DiseaseDetectionResult[] = [];

  for (const image of images) {
    const { tensor, info } = await preprocessImageToTensor(
      image.previewUrl,
      modelConfig.inputWidth,
      modelConfig.inputHeight,
      modelConfig.normalization
    );

    try {
      const { probabilities, inferenceTimeMs } = await runModelSoftmaxInference(
        'disease_detection',
        tensor
      );

      const paired: ClassProbability[] = modelConfig.labels
        .map((label, idx) => ({
          label,
          confidencePct: Math.round((probabilities[idx] ?? 0) * 1000) / 10,
        }))
        .sort((a, b) => b.confidencePct - a.confidencePct);

      const top = paired[0] ?? { label: 'Unknown', confidencePct: 0 };
      const isLowConfidence = top.confidencePct < modelConfig.confidenceThreshold;
      const isHealthy = !isLowConfidence && isHealthyClassName(top.label);
      const diseaseInfo =
        isLowConfidence || isHealthy ? null : lookupDiseaseKnowledge(top.label);

      results.push({
        imageId: image.id,
        fileName: image.fileName,
        previewUrl: image.previewUrl,
        predictedClass: isLowConfidence ? 'Unknown / Low Confidence' : top.label,
        isHealthy,
        isUnknownOrLowConfidence: isLowConfidence,
        confidencePct: top.confidencePct,
        topPredictions: paired.slice(0, 5),
        diseaseInfo,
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
