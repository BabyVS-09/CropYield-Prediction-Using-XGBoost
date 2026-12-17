import type { UploadedImageItem } from '../types/agriculture';

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);

export function validateImageFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasValidMime = ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

  if (!hasValidExt && !hasValidMime) {
    return `"${file.name}" is not a supported image format. Only JPG, JPEG, and PNG files are accepted.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is an empty file.`;
  }
  if (file.size > 20 * 1024 * 1024) {
    return `"${file.name}" exceeds the 20 MB per-image upload limit.`;
  }
  return null;
}

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      reject(new Error('Could not decode image dimensions.'));
    };
    img.src = url;
  });
}

export async function processUploadedImages(
  fileList: FileList | File[]
): Promise<{ items: UploadedImageItem[]; errors: string[] }> {
  const files = Array.from(fileList);
  const items: UploadedImageItem[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const validationErr = validateImageFile(file);
    if (validationErr) {
      errors.push(validationErr);
      continue;
    }

    const previewUrl = URL.createObjectURL(file);
    try {
      const dims = await readImageDimensions(previewUrl);
      items.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        previewUrl,
        naturalWidth: dims.width,
        naturalHeight: dims.height,
        file,
      });
    } catch {
      URL.revokeObjectURL(previewUrl);
      errors.push(`Failed to decode "${file.name}". Ensure it is a valid JPG/PNG image.`);
    }
  }

  return { items, errors };
}

export function revokeImagePreviews(items: UploadedImageItem[]): void {
  for (const item of items) {
    try {
      URL.revokeObjectURL(item.previewUrl);
    } catch {
      // Ignore already revoked URLs
    }
  }
}
