import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Play, Sliders, TrendingUp } from 'lucide-react';
import { DEFAULT_XGBOOST_PARAMS, predictSingleRecord } from '../services/xgboostEngine';
import type {
  CleanedDataset,
  NavigationTab,
  SinglePredictionResult,
  TrainedXGBoostModel,
  XGBoostHyperparameters,
} from '../types/agriculture';

interface YieldPredictionTabProps {
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  singlePrediction: SinglePredictionResult | null;
  selectedTarget: string;
  selectedFeatures: string[];
  onChangeTarget: (col: string) => void;
  onToggleFeature: (col: string) => void;
  onTrainModel: (params: XGBoostHyperparameters) => string | null;
  onSaveSinglePrediction: (res: SinglePredictionResult) => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const YieldPredictionTab: React.FC<YieldPredictionTabProps> = ({
  cleanedDataset,
  trainedModel,
  singlePrediction,
  selectedTarget,
  selectedFeatures,
  onChangeTarget,
  onToggleFeature,
  onTrainModel,
  onSaveSinglePrediction,
  onNavigate,
}) => {
  const [params, setParams] = useState<XGBoostHyperparameters>(DEFAULT_XGBOOST_PARAMS);
  const [trainError, setTrainError] = useState<string | null>(null);
  const [formInputs, setFormInputs] = useState<Record<string, string | number>>({});

  // Sync manual prediction form inputs with trained model features and sensible dataset medians/first categories
  useEffect(() => {
    if (!trainedModel || !cleanedDataset) return;
    const defaults: Record<string, string | number> = {};
    for (const feat of trainedModel.featureColumns) {
      if (trainedModel.encoder.numericFeatures.includes(feat)) {
        const median = trainedModel.encoder.numericMedians[feat] ?? 0;
        defaults[feat] = Math.round(median * 100) / 100;
      } else {
        const cats = trainedModel.encoder.categoryLists[feat] ?? [];
        defaults[feat] = cats[0] ?? '';
      }
    }
    setFormInputs(defaults);
  }, [trainedModel, cleanedDataset]);

  if (!cleanedDataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Dataset Required for XGBoost Training
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Upload or select a sample dataset and clean it first before training the XGBoost yield
          regression model.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('dataset')}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Open Dataset Upload & Cleaning
        </button>
      </div>
    );
  }

  const numericColumns = cleanedDataset.columns.filter((c) => c.dataType === 'numeric');
  const candidateFeatures = cleanedDataset.columns.filter(
    (c) => c.name !== selectedTarget && c.dataType !== 'empty'
  );

  const handleTrainClick = () => {
    setTrainError(null);
    const err = onTrainModel(params);
    if (err) setTrainError(err);
  };

  const handlePredictSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainedModel) return;
    const result = predictSingleRecord(trainedModel, formInputs);
    onSaveSinglePrediction(result);
  };

  const isTrainedOnActiveDataset =
    trainedModel !== null &&
    trainedModel.datasetId === cleanedDataset.id &&
    trainedModel.targetColumn === selectedTarget;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-slate-900">
                XGBoost Crop Yield Model Training
              </h2>
              <span
                className={`text-xs font-semibold ${
                  isTrainedOnActiveDataset ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                · {isTrainedOnActiveDataset ? 'Status: Trained' : 'Status: Not Trained'}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Second-order gradient boosted decision trees with L2 regularization, zero-leakage
              training-fold target encoding, and holdout test evaluation.
            </p>
          </div>

          <button
            type="button"
            onClick={handleTrainClick}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>{isTrainedOnActiveDataset ? 'Retrain XGBoost Model' : 'Train XGBoost Model'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Target Yield Column ({cleanedDataset.yieldUnit})
              <select
                value={selectedTarget}
                onChange={(e) => onChangeTarget(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {numericColumns.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className="text-xs font-semibold text-slate-700">
                Input Features ({selectedFeatures.length} selected · target excluded automatically)
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {candidateFeatures.map((col) => {
                  const checked = selectedFeatures.includes(col.name);
                  return (
                    <label
                      key={col.name}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-500 bg-emerald-50/50 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleFeature(col.name)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                        />
                        <span className="truncate font-medium">{col.name}</span>
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-slate-500">
                        {col.dataType === 'numeric' ? 'num' : 'cat'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Sliders className="h-3.5 w-3.5 text-emerald-700" />
              <span>XGBoost Hyperparameters</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-600">
                Estimators (Trees)
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={params.nEstimators}
                  onChange={(e) =>
                    setParams({ ...params, nEstimators: Math.max(10, Number(e.target.value) || 65) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900"
                />
              </label>
              <label className="text-xs text-slate-600">
                Max Tree Depth
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={params.maxDepth}
                  onChange={(e) =>
                    setParams({ ...params, maxDepth: Math.min(8, Math.max(2, Number(e.target.value) || 4)) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900"
                />
              </label>
              <label className="text-xs text-slate-600">
                Learning Rate (η)
                <input
                  type="number"
                  step={0.01}
                  min={0.01}
                  max={0.5}
                  value={params.learningRate}
                  onChange={(e) =>
                    setParams({ ...params, learningRate: Number(e.target.value) || 0.12 })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900"
                />
              </label>
              <label className="text-xs text-slate-600">
                L2 Regularization (λ)
                <input
                  type="number"
                  step={0.5}
                  min={0}
                  max={20}
                  value={params.lambda}
                  onChange={(e) => setParams({ ...params, lambda: Number(e.target.value) || 1.5 })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900"
                />
              </label>
              <label className="text-xs text-slate-600">
                Test Split Ratio
                <select
                  value={params.testSplitRatio}
                  onChange={(e) =>
                    setParams({ ...params, testSplitRatio: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900"
                >
                  <option value={0.15}>15% Test</option>
                  <option value={0.2}>20% Test</option>
                  <option value={0.25}>25% Test</option>
                  <option value={0.3}>30% Test</option>
                </select>
              </label>
              <label className="text-xs text-slate-600">
                Row Subsample
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={1}
                  value={params.subsample}
                  onChange={(e) =>
                    setParams({ ...params, subsample: Math.min(1, Math.max(0.5, Number(e.target.value) || 0.85)) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900"
                />
              </label>
            </div>
          </div>
        </div>

        {trainError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{trainError}</span>
          </div>
        )}
      </section>

      {trainedModel ? (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Test R² Score</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {trainedModel.metrics.r2.toFixed(4)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Train R²: {trainedModel.metrics.trainR2.toFixed(4)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Test RMSE</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {trainedModel.metrics.rmse.toFixed(3)} {trainedModel.yieldUnit}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Train RMSE: {trainedModel.metrics.trainRmse.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Test MAE</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {trainedModel.metrics.mae.toFixed(3)} {trainedModel.yieldUnit}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                MAPE: {trainedModel.metrics.mape.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Train / Test Split</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {trainedModel.trainRowCount} / {trainedModel.testRowCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {trainedModel.trees.length} trees · {trainedModel.featureColumns.length} features
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={handlePredictSubmit}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 lg:col-span-2"
            >
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Single-Record Manual Crop Yield Prediction
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enter field parameters below to predict {trainedModel.targetColumn} using the
                  trained XGBoost ensemble.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {trainedModel.featureColumns.map((feat) => {
                  const isNumeric = trainedModel.encoder.numericFeatures.includes(feat);
                  const colMeta = cleanedDataset.columns.find((c) => c.name === feat);
                  if (isNumeric) {
                    return (
                      <label key={feat} className="block text-xs font-medium text-slate-700">
                        <span>{feat}</span>
                        {colMeta?.min !== undefined && colMeta?.max !== undefined && (
                          <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                            ({colMeta.min.toFixed(1)}–{colMeta.max.toFixed(1)})
                          </span>
                        )}
                        <input
                          type="number"
                          step="any"
                          required
                          value={formInputs[feat] ?? ''}
                          onChange={(e) =>
                            setFormInputs({ ...formInputs, [feat]: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </label>
                    );
                  }

                  const categories = trainedModel.encoder.categoryLists[feat] ?? [];
                  return (
                    <label key={feat} className="block text-xs font-medium text-slate-700">
                      <span>{feat}</span>
                      <select
                        value={String(formInputs[feat] ?? categories[0] ?? '')}
                        onChange={(e) =>
                          setFormInputs({ ...formInputs, [feat]: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span>Predict Crop Yield</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('batch-prediction')}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Switch to Batch CSV Prediction
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Prediction Output
                </h3>
                {singlePrediction ? (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                      <p className="text-xs font-medium text-emerald-800">
                        Estimated {trainedModel.targetColumn}
                      </p>
                      <p className="mt-1 font-mono text-3xl font-bold text-emerald-900 tabular-nums">
                        {singlePrediction.predictedYield.toFixed(2)}{' '}
                        <span className="text-base font-semibold">{singlePrediction.yieldUnit}</span>
                      </p>
                      <p className="mt-2 font-mono text-xs text-emerald-800 tabular-nums">
                        Test RMSE Interval: {singlePrediction.confidenceBandLow.toFixed(2)} –{' '}
                        {singlePrediction.confidenceBandHigh.toFixed(2)} {singlePrediction.yieldUnit}
                      </p>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-700">Top Feature Drivers</p>
                      {trainedModel.featureImportance.slice(0, 5).map((fi) => (
                        <div key={fi.feature} className="flex items-center justify-between py-1">
                          <span className="text-slate-600">{fi.feature}</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {fi.gainImportancePct.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">
                    Submit the parameter form to compute an XGBoost yield estimate for a single
                    field configuration.
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>Target leakage prevented: {trainedModel.targetColumn} excluded from inputs.</span>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-5 text-sm text-amber-900">
          Model is not trained yet. Click <strong>Train XGBoost Model</strong> above to fit the
          gradient-boosted trees on your cleaned dataset before running single or batch yield
          predictions.
        </section>
      )}
    </div>
  );
};
