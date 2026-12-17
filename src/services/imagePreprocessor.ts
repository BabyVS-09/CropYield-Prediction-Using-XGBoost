import * as tf from '@tensorflow/tfjs';
import type { NormalizationMode, PreprocessedImageInfo } from '../types/agriculture';

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image into preprocessing canvas.'));
    img.src = src;
  });
}

export async function preprocessImageToTensor(
  previewUrl: string,
  targetWidth: number,
  targetHeight: number,
  normalization: NormalizationMode
): Promise<{ tensor: tf.Tensor4D; info: PreprocessedImageInfo }> {
  const img = await loadHtmlImage(previewUrl);
  const originalWidth = img.naturalWidth;
  const originalHeight = img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D Canvas context unavailable for image preprocessing.');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const pixels = imageData.data;
  const totalPixels = targetWidth * targetHeight;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    rSum += pixels[i];
    gSum += pixels[i + 1];
    bSum += pixels[i + 2];
  }

  const meanChannels: [number, number, number] = [
    Math.round((rSum / totalPixels) * 10) / 10,
    Math.round((gSum / totalPixels) * 10) / 10,
    Math.round((bSum / totalPixels) * 10) / 10,
  ];

  const tensor = tf.tidy(() => {
    const raw = tf.browser.fromPixels(canvas).toFloat();
    let normalized: tf.Tensor3D;

    if (normalization === '-1_1') {
      // MobileNetV2 standard [-1, 1] scaling
      normalized = raw.div(127.5).sub(1.0) as tf.Tensor3D;
    } else if (normalization === 'imagenet') {
      // ImageNet RGB mean subtraction
      const means = tf.tensor1d([123.68, 116.779, 103.939]);
      normalized = raw.sub(means) as tf.Tensor3D;
    } else {
      // Standard [0, 1] scaling
      normalized = raw.div(255.0) as tf.Tensor3D;
    }

    return normalized.expandDims(0) as tf.Tensor4D;
  });

  const info: PreprocessedImageInfo = {
    originalWidth,
    originalHeight,
    targetWidth,
    targetHeight,
    tensorShape: [1, targetHeight, targetWidth, 3],
    normalization,
    meanChannels,
  };

  return { tensor, info };
}
