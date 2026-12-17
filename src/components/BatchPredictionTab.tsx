import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Upload,
} from 'lucide-react';
import { resolveFeatureColumnMapping, runBatchYieldPrediction } from '../services/batchPrediction';
import { parseCsvFile } from '../services/datasetParser';
import {
  exportBatchPredictionsCSV,
  exportBatchPredictionsExcel,
} from '../services/excelExport';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  NavigationTab,
  RawDataset,
  TrainedXGBoostModel,
} from '../types/agriculture';

interface BatchPredictionTabProps {
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  batchSummary: BatchPredictionSummary | null;
  onSaveBatchSummary: (summary: BatchPredictionSummary) => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const BatchPredictionTab: React.FC<BatchPredictionTabProps> = ({
  cleanedDataset,
  trainedModel,
  batchSummary,
  onSaveBatchSummary,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [batchInputDataset, setBatchInputDataset] = useState<RawDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'predicted' | 'skipped'>('all');

  const activeSourceDataset: RawDataset | null = useMemo(() => {
    if (batchInputDataset) return batchInputDataset;
    if (!cleanedDataset) return null;
    return {
      id: cleanedDataset.id,
      name: `${cleanedDataset.name} (Cleaned)`,
      source: cleanedDataset.source,
      uploadedAt: cleanedDataset.cleaningReport.timestamp,
      headers: cleanedDataset.headers,
      rows: cleanedDataset.rows,
      columns: cleanedDataset.columns,
      suggestedTarget: cleanedDataset.targetColumn,
      suggestedFeatures: cleanedDataset.featureColumns,
      yieldUnit: cleanedDataset.yieldUnit,
    };
  }, [batchInputDataset, cleanedDataset]);

  const mappingInfo = useMemo(() => {
    if (!trainedModel || !activeSourceDataset) return null;
    return resolveFeatureColumnMapping(
      trainedModel.featureColumns,
      trainedModel.targetColumn,
      activeSourceDataset.headers
    );
  }, [trainedModel, activeSourceDataset]);

  if (!trainedModel) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Train XGBoost Model First
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Batch prediction requires a trained XGBoost regression model so the exact same feature
          encoders and trees are applied to every uploaded row.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('prediction')}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Go to Crop Yield Prediction
        </button>
      </div>
    );
  }

  const handleUploadBatchCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    const res = await parseCsvFile(file, { minRows: 1, requireNumericColumn: false });
    if (res.error || !res.dataset) {
      setError(res.error ?? 'Failed to parse batch CSV file.');
    } else {
      setBatchInputDataset(res.dataset);
      setNotice(
        `Loaded batch file "${res.dataset.name}" (${res.dataset.rows.length} rows). Click Run Batch Yield Prediction.`
      );
    }
    e.target.value = '';
  };

  const handleRunBatch = () => {
    if (!activeSourceDataset) return;
    setError(null);
    const result = runBatchYieldPrediction(activeSourceDataset, trainedModel);
    onSaveBatchSummary(result);
    setNotice(
      `Predicted ${result.successfulPredictions} of ${result.totalRecords} records (${result.skippedRecords} skipped).`
    );
  };

  const filteredRows = (batchSummary?.rows ?? []).filter((r) => {
    if (statusFilter === 'all') return true;
    return r.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Batch Crop Yield Prediction
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Predict <span className="font-mono text-xs font-semibold">Predicted_Yield</span> for
              every eligible row in an uploaded CSV dataset without target leakage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleUploadBatchCsv}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-emerald-700" />
              <span>Upload Batch CSV</span>
            </button>
            {batchInputDataset && cleanedDataset && (
              <button
                type="button"
                onClick={() => {
                  setBatchInputDataset(null);
                  setNotice('Switched batch input back to active cleaned dataset.');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Use Active Cleaned Dataset
              </button>
            )}
            <button
              type="button"
              onClick={handleRunBatch}
              disabled={!activeSourceDataset}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>Run Batch Yield Prediction</span>
            </button>
          </div>
        </div>

        {activeSourceDataset && mappingInfo && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Input Dataset: <strong className="text-slate-900">{activeSourceDataset.name}</strong>{' '}
                · {activeSourceDataset.rows.length} rows
              </span>
              {mappingInfo.matchedTargetColumn ? (
                <span className="font-medium text-emerald-800">
                  Target column "{mappingInfo.matchedTargetColumn}" detected — isolated for
                  evaluation only (excluded from XGBoost inputs)
                </span>
              ) : (
                <span>No actual yield column detected — pure inference mode</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {trainedModel.featureColumns.map((feat) => {
                const mapped = mappingInfo.featureMap[feat];
                return (
                  <div
                    key={feat}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      mapped
                        ? 'border-slate-200 bg-slate-50/70'
                        : 'border-amber-300 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <p className="font-medium truncate">{feat}</p>
                    <p className="mt-0.5 font-mono text-[11px] truncate text-slate-500">
                      {mapped ? `<- ${mapped}` : 'Missing in CSV'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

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
      </section>

      {batchSummary && (
        <section className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Records</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {batchSummary.totalRecords}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Successful</p>
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                {batchSummary.successfulPredictions}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Skipped / Invalid</p>
              <p className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
                {batchSummary.skippedRecords}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Avg Predicted ({batchSummary.yieldUnit})</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {batchSummary.avgPredictedYield?.toFixed(2) ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Min Predicted</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {batchSummary.minPredictedYield?.toFixed(2) ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Max Predicted</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {batchSummary.maxPredictedYield?.toFixed(2) ?? '—'}
              </p>
            </div>
          </div>

          {batchSummary.evaluationMetrics && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-semibold text-emerald-950">
                  Evaluation Against Actual "{batchSummary.targetColumnUsedForEvaluation}" (
                  {batchSummary.evaluationMetrics.evaluatedCount} rows)
                </p>
                <p className="text-xs text-emerald-800">
                  Computed strictly without feeding actual target values into model features.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-6 font-mono text-sm tabular-nums text-emerald-950">
                <span>MAE: {batchSummary.evaluationMetrics.mae.toFixed(3)}</span>
                <span>RMSE: {batchSummary.evaluationMetrics.rmse.toFixed(3)}</span>
                <span>R²: {batchSummary.evaluationMetrics.r2.toFixed(4)}</span>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
                {(
                  [
                    ['all', `All (${batchSummary.totalRecords})`],
                    ['predicted', `Predicted (${batchSummary.successfulPredictions})`],
                    ['skipped', `Skipped (${batchSummary.skippedRecords})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      statusFilter === key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const fn = exportBatchPredictionsCSV(batchSummary);
                    setNotice(`Downloaded batch predictions CSV: ${fn}`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Download Predictions CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fn = exportBatchPredictionsExcel(batchSummary);
                    setNotice(`Downloaded batch predictions Excel: ${fn}`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Download Predictions Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-3 font-semibold">Row</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    {batchSummary.columns.slice(0, 6).map((c) => (
                      <th key={c} className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                    <th className="py-2.5 pr-3 text-right font-semibold text-emerald-800 whitespace-nowrap">
                      Predicted_Yield ({batchSummary.yieldUnit})
                    </th>
                    {batchSummary.hasActualTarget && (
                      <>
                        <th className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">
                          Actual_Yield
                        </th>
                        <th className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">
                          Residual
                        </th>
                      </>
                    )}
                    <th className="py-2.5 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {filteredRows.slice(0, 100).map((row) => (
                    <tr key={row.rowNumber} className="hover:bg-slate-50/80">
                      <td className="py-2 pr-3 text-slate-400">{row.rowNumber}</td>
                      <td
                        className={`py-2 pr-3 font-sans font-medium ${
                          row.status === 'predicted' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {row.status === 'predicted' ? 'Predicted' : 'Skipped'}
                      </td>
                      {batchSummary.columns.slice(0, 6).map((c) => (
                        <td key={c} className="py-2 pr-3 text-slate-700 whitespace-nowrap">
                          {row.originalData[c] ?? ''}
                        </td>
                      ))}
                      <td className="py-2 pr-3 text-right font-semibold text-emerald-800">
                        {row.predictedYield !== null ? row.predictedYield.toFixed(3) : '—'}
                      </td>
                      {batchSummary.hasActualTarget && (
                        <>
                          <td className="py-2 pr-3 text-right text-slate-700">
                            {row.actualYield !== null ? row.actualYield.toFixed(3) : '—'}
                          </td>
                          <td className="py-2 pr-3 text-right text-slate-600">
                            {row.error !== null
                              ? `${row.error >= 0 ? '+' : ''}${row.error.toFixed(3)}`
                              : '—'}
                          </td>
                        </>
                      )}
                      <td className="py-2 font-sans text-slate-500">
                        {row.skipReason ?? 'Eligible'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredRows.length > 100 && (
              <p className="text-xs text-slate-500">
                Displaying first 100 of {filteredRows.length} rows in preview. Export CSV or Excel
                to inspect all {batchSummary.totalRecords} records.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
