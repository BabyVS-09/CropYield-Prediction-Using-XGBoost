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
import { detectCropDiseases } from '../services/diseaseDetectionService';
import { exportDiseaseResults } from '../services/excelExport';
import { processUploadedImages, revokeImagePreviews } from '../services/imageUploadService';
import type {
  DiseaseDetectionResult,
  ImageModelConfig,
  UploadedImageItem,
} from '../types/agriculture';
import { ImageModelConfigPanel } from './ImageModelConfigPanel';

interface DiseaseDetectionTabProps {
  modelConfig: ImageModelConfig;
  results: DiseaseDetectionResult[];
  onUpdateModelConfig: (next: ImageModelConfig) => void;
  onSaveResults: (res: DiseaseDetectionResult[]) => void;
}

export const DiseaseDetectionTab: React.FC<DiseaseDetectionTabProps> = ({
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

  const leafSpecimens = BUILTIN_SPECIMEN_IMAGES.filter(
    (s) => s.category === 'disease' || s.category === 'health'
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setNotice(`Queued leaf specimen "${spec.label.replace('_', ' ')}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leaf specimen.');
    }
  };

  const handleQueueAllSpecimens = async () => {
    setError(null);
    try {
      const loaded = await Promise.all(leafSpecimens.map(loadBuiltInSpecimenAsUpload));
      setImages((prev) => [...prev, ...loaded]);
      setNotice(`Queued ${loaded.length} leaf specimens for disease analysis.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load specimens.');
    }
  };

  const handleClear = () => {
    revokeImagePreviews(images);
    setImages([]);
  };

  const handleDetect = async () => {
    if (images.length === 0) return;
    setError(null);
    setNotice(null);
    setRunning(true);
    try {
      const next = await detectCropDiseases(images, modelConfig);
      onSaveResults(next);
      setNotice(`Completed leaf disease analysis on ${next.length} image(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disease detection failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <ImageModelConfigPanel
        kind="disease_detection"
        title="Crop Leaf Disease Detection Model"
        defaultLabelsHint="Healthy, Early_Blight"
        serverSlotPath="/models/disease-detection/model.json"
        config={modelConfig}
        onUpdateConfig={onUpdateModelConfig}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Upload Crop Leaf Images or Quick-Test Specimens
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Supports multi-image batch leaf analysis. Predictions below{' '}
              {modelConfig.confidenceThreshold}% confidence are flagged as Unknown / Low
              Confidence.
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
              <span>Upload Leaf Images</span>
            </button>
            <button
              type="button"
              onClick={handleQueueAllSpecimens}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span>Load Leaf Specimens</span>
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
              onClick={handleDetect}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>{running ? 'Analyzing...' : `Detect Diseases (${images.length})`}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Click a Leaf Specimen Photo to Queue for Testing:
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {leafSpecimens.map((spec) => (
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
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {spec.label.replace(/_/g, ' ')}
                  </p>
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
                    {img.naturalWidth}x{img.naturalHeight}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">
            Queue a leaf specimen above or upload leaf images in JPG, JPEG, or PNG format.
          </p>
        )}
      </section>

      {results.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Disease Detection &amp; Management Results ({results.length})
            </h3>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportDiseaseResults(results, 'csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportDiseaseResults(results, 'xlsx')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {results.map((res) => (
              <div
                key={res.imageId}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={res.previewUrl}
                    alt={res.fileName}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-slate-500">{res.fileName}</p>
                    <h4
                      className={`mt-0.5 font-display text-base font-semibold ${
                        res.isUnknownOrLowConfidence
                          ? 'text-amber-700'
                          : res.isHealthy
                            ? 'text-emerald-700'
                            : 'text-red-700'
                      }`}
                    >
                      {res.predictedClass.replace('_', ' ')}
                    </h4>
                    <div className="mt-1.5 flex items-center gap-2.5 max-w-xs">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            res.isUnknownOrLowConfidence
                              ? 'bg-amber-500'
                              : res.isHealthy
                                ? 'bg-emerald-600'
                                : 'bg-red-600'
                          }`}
                          style={{ width: `${Math.min(100, res.confidencePct)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-slate-700 tabular-nums">
                        {res.confidencePct.toFixed(1)}% · {res.inferenceTimeMs} ms
                      </span>
                    </div>
                  </div>
                </div>

                {res.isHealthy && (
                  <p className="text-xs leading-relaxed text-emerald-800">
                    Leaf classified as healthy within the trained model’s threshold. Continue
                    routine field scouting and balanced moisture management.
                  </p>
                )}

                {res.isUnknownOrLowConfidence && (
                  <p className="text-xs leading-relaxed text-amber-800">
                    Prediction confidence ({res.confidencePct.toFixed(1)}%) fell below the{' '}
                    {modelConfig.confidenceThreshold}% threshold. Retake a well-lit close-up of
                    a single leaf or consult an agronomist.
                  </p>
                )}

                {!res.isHealthy && !res.isUnknownOrLowConfidence && res.diseaseInfo && (
                  <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                    <p>
                      <strong className="text-slate-900">Pathogen:</strong>{' '}
                      {res.diseaseInfo.pathogenType}
                    </p>
                    <p>{res.diseaseInfo.description}</p>
                    <div>
                      <p className="font-semibold text-slate-900">
                        Preventive &amp; Management Guidance:
                      </p>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {res.diseaseInfo.preventiveMeasures.map((m, idx) => (
                          <li key={idx}>{m}</li>
                        ))}
                        {res.diseaseInfo.managementSuggestions.map((m, idx) => (
                          <li key={`mgmt_${idx}`}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {!res.isHealthy && !res.isUnknownOrLowConfidence && !res.diseaseInfo && (
                  <p className="border-t border-slate-100 pt-3 text-xs text-slate-600">
                    General guidance: Isolate affected foliage, avoid overhead irrigation during
                    humid periods, and consult local agricultural extension services for crop-specific
                    control measures.
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
