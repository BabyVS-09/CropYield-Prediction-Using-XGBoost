import { preprocessImageToTensor } from './imagePreprocessor';
import { runModelSoftmaxInference } from './tfModelManager';
import type {
  ClassProbability,
  CropIdentificationResult,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';

export async function identifyCropImages(
  images: UploadedImageItem[],
  modelConfig: ImageModelConfig
): Promise<CropIdentificationResult[]> {
  if (modelConfig.status !== 'ready' || modelConfig.labels.length === 0) {
    throw new Error(
      'Crop Identification model is not loaded. Supply a trained TensorFlow.js / Keras MobileNetV2 or CNN model before running predictions.'
    );
  }

  const results: CropIdentificationResult[] = [];

  for (const image of images) {
    const { tensor, info } = await preprocessImageToTensor(
      image.previewUrl,
      modelConfig.inputWidth,
      modelConfig.inputHeight,
      modelConfig.normalization
    );

    try {
      const { probabilities, inferenceTimeMs } = await runModelSoftmaxInference(
        'crop_identification',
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

      results.push({
        imageId: image.id,
        fileName: image.fileName,
        previewUrl: image.previewUrl,
        predictedCrop: isLowConfidence ? 'Unknown / Low Confidence' : top.label,
        confidencePct: top.confidencePct,
        isLowConfidence,
        topPredictions: paired.slice(0, 5),
        preprocessing: info,
        inferenceTimeMs,
        modelArchitecture: modelConfig.architecture,
        analyzedAt: new Date().toISOString(),
      });
    } finally {
      tensor.dispose();
    }
  }

  return results;
}
