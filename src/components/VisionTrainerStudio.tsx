import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BUILTIN_SPECIMEN_IMAGES,
  loadBuiltInSpecimenAsUpload,
} from '../data/sampleImages';
import { processUploadedImages } from '../services/imageUploadService';
import { registerRuntimeModel } from '../services/tfModelManager';
import {
  downloadTrainedModelBundle,
  trainCustomCnnInBrowser,
  type BrowserTrainedModelResult,
  type EpochMetric,
  type TrainingClassBucket,
} from '../services/visionTrainer';
import type { ImageModelConfig, ImageModelKind } from '../types/agriculture';

interface VisionTrainerStudioProps {
  onActivateTrainedModel: (kind: ImageModelKind, config: ImageModelConfig) => void;
}

export const VisionTrainerStudio: React.FC<VisionTrainerStudioProps> = ({
  onActivateTrainedModel,
}) => {
  const [targetKind, setTargetKind] = useState<ImageModelKind>('crop_identification');
  const [epochs, setEpochs] = useState<number>(18);
  const [buckets, setBuckets] = useState<TrainingClassBucket[]>([
    { id: 'cls_1', label: 'Rice', images: [] },
    { id: 'cls_2', label: 'Wheat', images: [] },
    { id: 'cls_3', label: 'Maize', images: [] },
  ]);
  const [training, setTraining] = useState(false);
  const [epochMetrics, setEpochMetrics] = useState<EpochMetric[]>([]);
  const [trainedResult, setTrainedResult] = useState<BrowserTrainedModelResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoadStarterPack = async () => {
    setError(null);
    setNotice(null);
    try {
      if (targetKind === 'crop_identification') {
        const specs = BUILTIN_SPECIMEN_IMAGES.filter((s) => s.category === 'crop');
        const loaded = await Promise.all(
          specs.map(async (s) => ({
            id: `b_${s.id}`,
            label: s.label,
            images: [await loadBuiltInSpecimenAsUpload(s)],
          }))
        );
        setBuckets(loaded);
        setNotice(`Loaded all ${loaded.length} built-in crop specimen classes into trainer.`);
      } else if (targetKind === 'disease_detection') {
        const healthy = BUILTIN_SPECIMEN_IMAGES.find((s) => s.id === 'spec_healthy_leaf')!;
        const blight = BUILTIN_SPECIMEN_IMAGES.find((s) => s.id === 'spec_blight')!;
        setBuckets([
          { id: 'b_h', label: 'Healthy', images: [await loadBuiltInSpecimenAsUpload(healthy)] },
          { id: 'b_b', label: 'Early_Blight', images: [await loadBuiltInSpecimenAsUpload(blight)] },
        ]);
        setNotice('Loaded built-in Healthy & Early_Blight leaf specimens into training classes.');
      } else {
        const healthy = BUILTIN_SPECIMEN_IMAGES.find((s) => s.id === 'spec_healthy_leaf')!;
        const rice = BUILTIN_SPECIMEN_IMAGES.find((s) => s.id === 'spec_rice')!;
        const blight = BUILTIN_SPECIMEN_IMAGES.find((s) => s.id === 'spec_blight')!;
        setBuckets([
          {
            id: 'b_h',
            label: 'Healthy',
            images: [
              await loadBuiltInSpecimenAsUpload(healthy),
              await loadBuiltInSpecimenAsUpload(rice),
            ],
          },
          { id: 'b_d', label: 'Diseased', images: [await loadBuiltInSpecimenAsUpload(blight)] },
        ]);
        setNotice('Loaded built-in Healthy & Diseased specimens into training classes.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load starter specimens.');
    }
  };

  const handleAddClass = () => {
    setBuckets((prev) => [
      ...prev,
      { id: `cls_${Date.now()}`, label: `Class_${prev.length + 1}`, images: [] },
    ]);
  };

  const handleRemoveClass = (id: string) => {
    setBuckets((prev) => prev.filter((b) => b.id !== id));
  };

  const handleUploadClassImages = async (id: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const { items, errors } = await processUploadedImages(files);
    if (errors.length > 0) setError(errors.join(' '));
    if (items.length > 0) {
      setBuckets((prev) =>
        prev.map((b) => (b.id === id ? { ...b, images: [...b.images, ...items] } : b))
      );
    }
  };

  const handleTrainCnn = async () => {
    setError(null);
    setNotice(null);
    setEpochMetrics([]);
    setTrainedResult(null);
    setTraining(true);

    try {
      const result = await trainCustomCnnInBrowser(targetKind, buckets, {
        inputSize: 32,
        epochs,
        confidenceThreshold: 55,
        onEpoch: (metric) => {
          setEpochMetrics((prev) => [...prev, metric]);
        },
      });
      setTrainedResult(result);
      const activated = registerRuntimeModel(targetKind, result.model, result.config);
      onActivateTrainedModel(targetKind, activated);
      setNotice(
        `Trained & activated ${result.config.labels.length}-class CNN (${result.sampleCount} augmented samples, ${result.finalAccuracyPct}% training accuracy).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CNN training failed.');
    } finally {
      setTraining(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4.5 w-4.5 text-emerald-700" />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              In-Browser CNN Vision Training Studio
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 max-w-3xl">
            Add training images for any crop or leaf disease classes (or preload our built-in
            specimens), train a live TensorFlow.js Conv2D neural network with geometric &amp;
            lighting augmentation, and activate it immediately for inference.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadStarterPack}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            Load Built-In Specimens
          </button>
          <button
            type="button"
            disabled={training}
            onClick={handleTrainCnn}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
          >
            {training ? 'Training CNN...' : 'Train & Activate CNN'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <label className="text-xs font-medium text-slate-700">
          Target Vision Pipeline
          <select
            value={targetKind}
            onChange={(e) => setTargetKind(e.target.value as ImageModelKind)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            <option value="crop_identification">Crop Identification</option>
            <option value="disease_detection">Disease Detection</option>
            <option value="crop_health">Crop Health Analysis</option>
          </select>
        </label>

        <label className="text-xs font-medium text-slate-700">
          Training Epochs ({epochs})
          <input
            type="range"
            min={8}
            max={35}
            value={epochs}
            onChange={(e) => setEpochs(Number(e.target.value))}
            className="mt-2.5 w-full accent-emerald-700"
          />
        </label>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleAddClass}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-700" />
            <span>Add Class Bucket</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {buckets.map((bucket) => (
          <div
            key={bucket.id}
            className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={bucket.label}
                onChange={(e) =>
                  setBuckets((prev) =>
                    prev.map((b) => (b.id === bucket.id ? { ...b, label: e.target.value } : b))
                  )
                }
                aria-label="Class label"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
              />
              {buckets.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveClass(bucket.id)}
                  aria-label={`Remove ${bucket.label}`}
                  className="rounded p-1 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                <ImagePlus className="h-3.5 w-3.5 text-emerald-700" />
                <span>Add Images</span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={(e) => {
                    handleUploadClassImages(bucket.id, e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {bucket.images.length} image(s)
              </span>
            </div>

            {bucket.images.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {bucket.images.map((img) => (
                  <img
                    key={img.id}
                    src={img.previewUrl}
                    alt={img.fileName}
                    className="h-10 w-10 rounded object-cover border border-slate-200"
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{notice}</span>
          </span>
          {trainedResult && (
            <button
              type="button"
              onClick={() =>
                downloadTrainedModelBundle(
                  trainedResult.model,
                  trainedResult.config.labels,
                  `cropyield_${targetKind}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-700 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download model.json + .bin</span>
            </button>
          )}
        </div>
      )}

      {epochMetrics.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold text-slate-700">
            Live CNN Training Progression (Epoch Loss &amp; Accuracy %)
          </h4>
          <div className="mt-3 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={epochMetrics} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#047857' }} />
                <Tooltip />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="accuracy"
                  name="Accuracy (%)"
                  stroke="#047857"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="loss"
                  name="Cross-Entropy Loss"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
};
