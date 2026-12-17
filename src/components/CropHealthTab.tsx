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
import { analyzeCropHealthImages } from '../services/cropHealthService';
import { exportHealthResults } from '../services/excelExport';
import { processUploadedImages, revokeImagePreviews } from '../services/imageUploadService';
import type {
  CropHealthResult,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';
import { ImageModelConfigPanel } from './ImageModelConfigPanel';

interface CropHealthTabProps {
  modelConfig: ImageModelConfig;
  results: CropHealthResult[];
  onUpdateModelConfig: (next: ImageModelConfig) => void;
  onSaveResults: (res: CropHealthResult[]) => void;
}

export const CropHealthTab: React.FC<CropHealthTabProps> = ({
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    const { items, errors } = await processUploadedImages(files);
    if (errors.length > 0) setError(errors.join(' '));
    if (items.length > 0) setImages((prev) => [...prev, ...items]);
    e.target.value = '';
  };

  const handleQueueSpecimen = async (spec: BuiltInSpecimenImage) => {
    setError(null);
    try {
      const item = await loadBuiltInSpecimenAsUpload(spec);
      setImages((prev) => [...prev, item]);
      setNotice(`Queued specimen "${spec.fileName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load specimen.');
    }
  };

  const handleQueueAllSpecimens = async () => {
    setError(null);
    try {
      const loaded = await Promise.all(BUILTIN_SPECIMEN_IMAGES.map(loadBuiltInSpecimenAsUpload));
      setImages((prev) => [...prev, ...loaded]);
      setNotice(`Queued all ${loaded.length} crop & leaf specimens for health classification.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load specimens.');
    }
  };

  const handleClear = () => {
    revokeImagePreviews(images);
    setImages([]);
  };

  const handleAnalyze = async () => {
    if (images.length === 0) return;
    setError(null);
    setNotice(null);
    setRunning(true);
    try {
      const next = await analyzeCropHealthImages(images, modelConfig);
      onSaveResults(next);
      setNotice(`Classified crop health status across ${next.length} image(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Crop health analysis failed.');
    } finally {
      setRunning(false);
    }
  };

  const healthyCount = results.filter((r) => r.healthStatus === 'Healthy').length;
  const diseasedCount = results.filter((r) => r.healthStatus === 'Diseased').length;
  const uncertainCount = results.filter((r) => r.healthStatus === 'Uncertain').length;

  return (
    <div className="space-y-6">
      <ImageModelConfigPanel
        kind="crop_health"
        title="Crop Health Classification Model"
        defaultLabelsHint="Healthy, Diseased"
        serverSlotPath="/models/crop-health/model.json"
        config={modelConfig}
        onUpdateConfig={onUpdateModelConfig}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Crop Health Analysis (Healthy / Diseased / Uncertain)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Classifies plant images strictly into supported health categories without
              fabricating nutrient deficiency or image-based yield estimates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-emerald-700" />
              <span>Upload Crop Images</span>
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
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              disabled={images.length === 0 || running || modelConfig.status !== 'ready'}
              onClick={handleAnalyze}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>{running ? 'Analyzing...' : `Analyze Health (${images.length})`}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Click Any Field Specimen Photo to Queue for Health Classification:
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {BUILTIN_SPECIMEN_IMAGES.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => handleQueueSpecimen(spec)}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-2 text-left transition-colors hover:border-emerald-500 hover:bg-white"
              >
                <img
                  src={spec.url}
                  alt={spec.label}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-md object-cover border border-slate-200"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {spec.label.replace(/_/g, ' ')}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{spec.subtitle}</p>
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
                    {img.naturalWidth}x{img.naturalHeight}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">
            Queue specimens above or upload JPG, JPEG, or PNG images to classify crop health.
          </p>
        )}
      </section>

      {results.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Crop Health Classification Table ({results.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Healthy: {healthyCount} · Diseased: {diseasedCount} · Uncertain: {uncertainCount}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportHealthResults(results, 'csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportHealthResults(results, 'xlsx')}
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
                  <th className="py-2.5 pr-4 font-semibold">Health Classification</th>
                  <th className="py-2.5 pr-4 font-semibold">Model Output Label</th>
                  <th className="py-2.5 pr-4 font-semibold">Confidence</th>
                  <th className="py-2.5 pr-4 font-semibold">Tensor</th>
                  <th className="py-2.5 text-right font-semibold">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.imageId}>
                    <td className="py-2.5 pr-3">
                      <img
                        src={r.previewUrl}
                        alt={r.fileName}
                        className="h-11 w-11 rounded object-cover border border-slate-200"
                      />
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{r.fileName}</td>
                    <td
                      className={`py-2.5 pr-4 font-semibold ${
                        r.healthStatus === 'Healthy'
                          ? 'text-emerald-700'
                          : r.healthStatus === 'Diseased'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {r.healthStatus}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">{r.rawPredictedLabel}</td>
                    <td className="py-2.5 pr-4 w-36">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              r.healthStatus === 'Healthy'
                                ? 'bg-emerald-600'
                                : r.healthStatus === 'Diseased'
                                  ? 'bg-red-600'
                                  : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.min(100, r.confidencePct)}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {r.confidencePct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-500">
                      {r.preprocessing.targetWidth}x{r.preprocessing.targetHeight}
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-500 tabular-nums">
                      {r.inferenceTimeMs} ms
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
