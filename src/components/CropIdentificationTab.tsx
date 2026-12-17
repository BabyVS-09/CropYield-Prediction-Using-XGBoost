import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BUILTIN_SPECIMEN_IMAGES,
  loadBuiltInSpecimenAsUpload,
  type BuiltInSpecimenImage,
} from '../data/sampleImages';
import { identifyCropImages } from '../services/cropIdentificationService';
import { exportCropIdResults } from '../services/excelExport';
import { processUploadedImages, revokeImagePreviews } from '../services/imageUploadService';
import { getTargetCropCoverage } from '../services/tfModelManager';
import type {
  CropIdentificationResult,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';
import { ImageModelConfigPanel } from './ImageModelConfigPanel';

interface CropIdentificationTabProps {
  modelConfig: ImageModelConfig;
  results: CropIdentificationResult[];
  onUpdateModelConfig: (next: ImageModelConfig) => void;
  onSaveResults: (res: CropIdentificationResult[]) => void;
}

export const CropIdentificationTab: React.FC<CropIdentificationTabProps> = ({
  modelConfig,
  results,
  onUpdateModelConfig,
  onSaveResults,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const coverage = getTargetCropCoverage(modelConfig.labels);
  const cropSpecimens = BUILTIN_SPECIMEN_IMAGES.filter((s) => s.category === 'crop');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    const { items, errors } = await processUploadedImages(files);
    if (errors.length > 0) setError(errors.join(' '));
    if (items.length > 0) {
      setImages((prev) => [...prev, ...items]);
    }
    e.target.value = '';
  };

  const handleQueueSpecimen = async (spec: BuiltInSpecimenImage) => {
    setError(null);
    try {
      const item = await loadBuiltInSpecimenAsUpload(spec);
      setImages((prev) => [...prev, item]);
      setNotice(`Queued "${spec.label}" field specimen (${spec.fileName}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load specimen image.');
    }
  };

  const handleQueueAllSpecimens = async () => {
    setError(null);
    try {
      const loaded = await Promise.all(cropSpecimens.map(loadBuiltInSpecimenAsUpload));
      setImages((prev) => [...prev, ...loaded]);
      setNotice(`Queued all ${loaded.length} crop specimens for batch identification.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load specimen images.');
    }
  };

  const handleClearImages = () => {
    revokeImagePreviews(images);
    setImages([]);
  };

  const handleRunIdentification = async () => {
    if (images.length === 0) return;
    setError(null);
    setNotice(null);
    setRunning(true);
    try {
      const next = await identifyCropImages(images, modelConfig);
      onSaveResults(next);
      setNotice(`Identified ${next.length} crop image(s) using ${modelConfig.architecture}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Crop identification failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <ImageModelConfigPanel
        kind="crop_identification"
        title="Crop Identification Model"
        defaultLabelsHint="Rice, Wheat, Maize (or upload a 10-crop MobileNetV2 model)"
        serverSlotPath="/models/crop-identification/model.json"
        config={modelConfig}
        onUpdateConfig={onUpdateModelConfig}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Target Crop Taxonomy Support Status
            </h3>
            <p className="text-xs text-slate-500">
              Only categories present in your loaded model’s trained class labels are active for
              classification.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
            {coverage.filter((c) => c.supported).length} / {coverage.length} target crops active
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {coverage.map((item) => (
            <div
              key={item.crop}
              className={`rounded-lg border px-3 py-2 text-xs ${
                item.supported
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 font-medium'
                  : 'border-slate-200 bg-slate-50/60 text-slate-500'
              }`}
            >
              <p>{item.crop}</p>
              <p className="mt-0.5 text-[11px]">
                {item.supported ? 'Trained in model' : 'Awaiting model class'}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Upload Crop Images or Quick-Test Field Specimens
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Supports multiple JPG, JPEG, and PNG uploads. Preprocessed to {modelConfig.inputWidth}
              x{modelConfig.inputHeight} RGB tensor prior to inference.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-emerald-700" />
              <span>Upload Images</span>
            </button>
            <button
              type="button"
              onClick={handleQueueAllSpecimens}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span>Load All Specimens</span>
            </button>
            {images.length > 0 && (
              <button
                type="button"
                onClick={handleClearImages}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              disabled={images.length === 0 || running || modelConfig.status !== 'ready'}
              onClick={handleRunIdentification}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>{running ? 'Classifying...' : `Identify Crops (${images.length})`}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Click a Field Specimen Photo to Queue for Testing:
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {cropSpecimens.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => handleQueueSpecimen(spec)}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 text-left transition-colors hover:border-emerald-500 hover:bg-white"
              >
                <img
                  src={spec.url}
                  alt={spec.label}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-md object-cover border border-slate-200"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{spec.label} Specimen</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{spec.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{notice}</span>
          </div>
        )}

        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {images.map((img) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
              >
                <img
                  src={img.previewUrl}
                  alt={img.fileName}
                  className="h-32 w-full object-cover"
                />
                <div className="p-2.5 text-xs">
                  <p className="truncate font-medium text-slate-800">{img.fileName}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    {img.naturalWidth}x{img.naturalHeight} · {(img.sizeBytes / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">
            Queue one or more field specimens above or upload your own JPG/PNG crop images.
          </p>
        )}
      </section>

      {results.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Crop Identification Results ({results.length})
            </h3>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportCropIdResults(results, 'csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportCropIdResults(results, 'xlsx')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Preview</th>
                  <th className="py-2.5 pr-4 font-semibold">File Name</th>
                  <th className="py-2.5 pr-4 font-semibold">Predicted Crop</th>
                  <th className="py-2.5 pr-4 font-semibold">Confidence</th>
                  <th className="py-2.5 pr-4 font-semibold">Top Runner-Up Classes</th>
                  <th className="py-2.5 pr-4 font-semibold">Tensor</th>
                  <th className="py-2.5 text-right font-semibold">Inference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((res) => (
                  <tr key={res.imageId}>
                    <td className="py-2.5 pr-3">
                      <img
                        src={res.previewUrl}
                        alt={res.fileName}
                        className="h-11 w-11 rounded object-cover border border-slate-200"
                      />
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{res.fileName}</td>
                    <td
                      className={`py-2.5 pr-4 font-semibold ${
                        res.isLowConfidence ? 'text-amber-700' : 'text-emerald-800'
                      }`}
                    >
                      {res.predictedCrop}
                    </td>
                    <td className="py-2.5 pr-4 w-36">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              res.isLowConfidence ? 'bg-amber-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.min(100, res.confidencePct)}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {res.confidencePct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600 tabular-nums">
                      {res.topPredictions
                        .slice(0, 3)
                        .map((p) => `${p.label} (${p.confidencePct.toFixed(1)}%)`)
                        .join(' · ')}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500">
                      {res.preprocessing.targetWidth}x{res.preprocessing.targetHeight}
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-500 tabular-nums">
                      {res.inferenceTimeMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
