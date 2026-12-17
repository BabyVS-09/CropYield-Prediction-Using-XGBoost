import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FolderUp, Link2, Settings2, Trash2 } from 'lucide-react';
import {
  configureModelFromBrowserFiles,
  configureModelFromUrl,
  unloadTFModel,
} from '../services/tfModelManager';
import type { ImageModelConfig, ImageModelKind, NormalizationMode } from '../types/agriculture';

interface ImageModelConfigPanelProps {
  kind: ImageModelKind;
  title: string;
  defaultLabelsHint: string;
  serverSlotPath: string;
  config: ImageModelConfig;
  onUpdateConfig: (next: ImageModelConfig) => void;
}

export const ImageModelConfigPanel: React.FC<ImageModelConfigPanelProps> = ({
  kind,
  title,
  defaultLabelsHint,
  serverSlotPath,
  config,
  onUpdateConfig,
}) => {
  const modelFilesRef = useRef<HTMLInputElement | null>(null);
  const labelsFileRef = useRef<HTMLInputElement | null>(null);
  const [expanded, setExpanded] = useState(config.status !== 'ready');
  const [architecture, setArchitecture] = useState<'MobileNetV2' | 'Custom CNN'>(
    config.architecture
  );
  const [normalization, setNormalization] = useState<NormalizationMode>(config.normalization);
  const [inputSize, setInputSize] = useState<number>(config.inputWidth);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(
    config.confidenceThreshold
  );
  const [labelsInput, setLabelsInput] = useState<string>(
    config.labels.length > 0 ? config.labels.join(', ') : ''
  );
  const [modelUrl, setModelUrl] = useState<string>(config.modelUrl ?? serverSlotPath);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseLabels = (): string[] =>
    labelsInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleLabelsJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          setLabelsInput(parsed.map(String).join(', '));
        } else if (parsed && Array.isArray(parsed.labels)) {
          setLabelsInput(parsed.labels.map(String).join(', '));
        } else {
          setError('labels.json must be a JSON array of strings or { "labels": [...] }.');
        }
      } else {
        setLabelsInput(
          text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .join(', ')
        );
      }
    } catch {
      setError('Could not parse uploaded class labels file.');
    }
    e.target.value = '';
  };

  const handleLoadLocalFiles = async () => {
    setError(null);
    if (selectedFiles.length === 0) {
      setError('Select model.json and all .bin weight shard files exported by tensorflowjs_converter.');
      return;
    }
    const labels = parseLabels();
    if (labels.length < 2) {
      setError('Enter the trained class labels (comma or newline separated) matching your model output layer.');
      return;
    }
    setLoading(true);
    try {
      const next = await configureModelFromBrowserFiles(kind, selectedFiles, labels, {
        architecture,
        normalization,
        confidenceThreshold,
        inputWidth: inputSize,
        inputHeight: inputSize,
      });
      onUpdateConfig(next);
      setExpanded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load TensorFlow.js model files.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadFromUrl = async () => {
    setError(null);
    const labels = parseLabels();
    if (labels.length < 2) {
      setError('Enter the trained class labels (comma or newline separated) matching your model output layer.');
      return;
    }
    setLoading(true);
    try {
      const next = await configureModelFromUrl(kind, modelUrl, labels, {
        architecture,
        normalization,
        confidenceThreshold,
        inputWidth: inputSize,
        inputHeight: inputSize,
        sourceType: modelUrl.startsWith('/models/') ? 'server_hosted' : 'url',
      });
      onUpdateConfig(next);
      setExpanded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load TensorFlow.js model from URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnload = () => {
    const reset = unloadTFModel(kind);
    onUpdateConfig(reset);
    setSelectedFiles([]);
    setExpanded(true);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {title} — Trained Model Configuration
            </h3>
            <span
              className={`text-xs font-semibold ${
                config.status === 'ready' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              · {config.status === 'ready' ? 'Model Ready' : 'Trained Model Required'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            {config.status === 'ready'
              ? `${config.architecture} · ${config.modelName} · Input ${config.inputWidth}x${config.inputHeight} · ${config.labels.length} trained classes · Threshold ${config.confidenceThreshold}%`
              : 'No trained TensorFlow.js / Keras weights loaded. Supply a trained MobileNetV2 or CNN model below to enable real inference.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {config.status === 'ready' && (
            <button
              type="button"
              onClick={handleUnload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Unload</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <Settings2 className="h-3.5 w-3.5 text-emerald-700" />
            <span>{expanded ? 'Hide Configuration' : 'Configure Model'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-100 pt-4 space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 space-y-1">
            <p className="font-semibold">Trained TensorFlow / Keras Model Required (No Random/Mock Outputs)</p>
            <p className="leading-relaxed">
              Export your trained Keras <code>.h5</code> or SavedModel MobileNetV2 / CNN using{' '}
              <code>tensorflowjs_converter --input_format=keras model.h5 tfjs_model/</code>, then
              either upload <code>model.json</code> + <code>group1-shard*.bin</code> here, or place
              them under <code>public{serverSlotPath.replace('/model.json', '')}/</code> on the
              server alongside <code>labels.json</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-700">
              Architecture
              <select
                value={architecture}
                onChange={(e) =>
                  setArchitecture(e.target.value as 'MobileNetV2' | 'Custom CNN')
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="MobileNetV2">MobileNetV2</option>
                <option value="Custom CNN">Custom CNN</option>
              </select>
            </label>

            <label className="text-xs font-medium text-slate-700">
              Input Tensor Size (px)
              <select
                value={inputSize}
                onChange={(e) => setInputSize(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              >
                <option value={224}>224 x 224</option>
                <option value={192}>192 x 192</option>
                <option value={160}>160 x 160</option>
                <option value={128}>128 x 128</option>
                <option value={256}>256 x 256</option>
              </select>
            </label>

            <label className="text-xs font-medium text-slate-700">
              Pixel Normalization
              <select
                value={normalization}
                onChange={(e) => setNormalization(e.target.value as NormalizationMode)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="-1_1">MobileNetV2 [-1, 1]</option>
                <option value="0_1">Rescale [0, 1]</option>
                <option value="imagenet">ImageNet Mean Subtraction</option>
              </select>
            </label>

            <label className="text-xs font-medium text-slate-700">
              Confidence Threshold ({confidenceThreshold}%)
              <input
                type="range"
                min={30}
                max={95}
                value={confidenceThreshold}
                onChange={(e) => {
                  const nextThresh = Number(e.target.value);
                  setConfidenceThreshold(nextThresh);
                  if (config.status === 'ready') {
                    onUpdateConfig({ ...config, confidenceThreshold: nextThresh });
                  }
                }}
                className="mt-2.5 w-full accent-emerald-700"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Trained Class Labels (in exact model output index order, comma or newline separated)
              </label>
              <input
                ref={labelsFileRef}
                type="file"
                accept=".json,.txt"
                onChange={handleLabelsJsonUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => labelsFileRef.current?.click()}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Import labels.json / labels.txt
              </button>
            </div>
            <textarea
              rows={2}
              value={labelsInput}
              onChange={(e) => setLabelsInput(e.target.value)}
              placeholder={defaultLabelsHint}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-800">
                Option A: Load Local TF.js Model Files (model.json + .bin weights)
              </p>
              <input
                ref={modelFilesRef}
                type="file"
                multiple
                accept=".json,.bin"
                onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => modelFilesRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <FolderUp className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Select model.json &amp; .bin files</span>
                </button>
                <span className="text-xs text-slate-500">
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} file(s) selected`
                    : 'No files selected'}
                </span>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleLoadLocalFiles}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {loading ? 'Loading Model...' : 'Load Selected Model Files'}
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-800">
                Option B: Load Hosted or Server-Placed model.json URL
              </p>
              <input
                type="text"
                value={modelUrl}
                onChange={(e) => setModelUrl(e.target.value)}
                placeholder={serverSlotPath}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleLoadFromUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-4 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>{loading ? 'Loading...' : 'Load Model from URL'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {config.status === 'ready' && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Loaded {config.architecture} with {config.labels.length} active classes:{' '}
                {config.labels.join(', ')}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
