import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
} from 'lucide-react';
import { SAMPLE_DATASET_SPECS } from '../data/sampleDatasets';
import { exportCleanedCSV, exportCleanedExcel } from '../services/excelExport';
import { parseCsvFile } from '../services/datasetParser';
import type {
  CleanedDataset,
  CleaningOptions,
  RawDataset,
} from '../types/agriculture';

interface DatasetCleaningTabProps {
  rawDataset: RawDataset | null;
  cleanedDataset: CleanedDataset | null;
  selectedTarget: string;
  selectedFeatures: string[];
  cleaningOptions: CleaningOptions;
  onLoadRawDataset: (raw: RawDataset) => void;
  onLoadSampleDataset: (sampleId: string) => void;
  onChangeTarget: (col: string) => void;
  onToggleFeature: (col: string) => void;
  onChangeCleaningOptions: (next: CleaningOptions) => void;
  onRunCleaning: () => void;
}

type InspectorView = 'cleaned' | 'comparison' | 'normalized' | 'columns';

export const DatasetCleaningTab: React.FC<DatasetCleaningTabProps> = ({
  rawDataset,
  cleanedDataset,
  selectedTarget,
  selectedFeatures,
  cleaningOptions,
  onLoadRawDataset,
  onLoadSampleDataset,
  onChangeTarget,
  onToggleFeature,
  onChangeCleaningOptions,
  onRunCleaning,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [inspectorView, setInspectorView] = useState<InspectorView>('cleaned');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setStatusMessage(null);
    const { dataset, error } = await parseCsvFile(file);
    if (error || !dataset) {
      setUploadError(error ?? 'Failed to parse CSV file.');
    } else {
      onLoadRawDataset(dataset);
      setStatusMessage(
        `Loaded "${dataset.name}" (${dataset.rows.length} records, ${dataset.headers.length} columns). Review target & feature selection below, then clean.`
      );
    }
    e.target.value = '';
  };

  const handleDownloadCsv = () => {
    if (!cleanedDataset) return;
    const filename = exportCleanedCSV(cleanedDataset);
    setStatusMessage(`Downloaded cleaned CSV: ${filename}`);
  };

  const handleDownloadExcel = () => {
    if (!cleanedDataset) return;
    const filename = exportCleanedExcel(cleanedDataset);
    setStatusMessage(`Downloaded cleaned Excel workbook: ${filename}`);
  };

  const numericColumns = rawDataset?.columns.filter((c) => c.dataType === 'numeric') ?? [];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Dataset Upload, Schema Detection & Automated Cleaning
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload any agricultural CSV dataset or load a built-in sample. Column names, types,
              and agronomic roles are detected automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              <span>Upload CSV Dataset</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {SAMPLE_DATASET_SPECS.map((spec) => {
            const isActive = rawDataset?.id === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => {
                  setUploadError(null);
                  onLoadSampleDataset(spec.id);
                  setStatusMessage(`Loaded sample dataset: ${spec.title}`);
                }}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300 hover:bg-white'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{spec.title}</p>
                <p className="mt-1 text-xs text-slate-600">{spec.subtitle}</p>
              </button>
            );
          })}
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {statusMessage && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {rawDataset && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Detected Schema & Feature Selection
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {rawDataset.name} · {rawDataset.rows.length} rows · {rawDataset.headers.length} columns
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <span>Target Column:</span>
                <select
                  value={selectedTarget}
                  onChange={(e) => onChangeTarget(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  {numericColumns.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Include Feature</th>
                  <th className="py-2.5 pr-4">Column Name</th>
                  <th className="py-2.5 pr-4">Detected Type</th>
                  <th className="py-2.5 pr-4">Agronomic Role</th>
                  <th className="py-2.5 pr-4 text-right">Missing</th>
                  <th className="py-2.5 pr-4 text-right">Unique</th>
                  <th className="py-2.5">Range / Samples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rawDataset.columns.map((col) => {
                  const isTarget = col.name === selectedTarget;
                  const isFeature = selectedFeatures.includes(col.name);
                  return (
                    <tr key={col.name} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        {isTarget ? (
                          <span className="font-mono text-xs font-semibold text-emerald-700">
                            TARGET
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={isFeature}
                            disabled={col.dataType === 'empty'}
                            onChange={() => onToggleFeature(col.name)}
                            aria-label={`Use ${col.name} as feature`}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                          />
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{col.name}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                        {col.dataType}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600 capitalize">
                        {col.role.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {col.missingCount}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {col.uniqueCount}
                      </td>
                      <td className="py-2.5 font-mono text-xs tabular-nums text-slate-600">
                        {col.dataType === 'numeric' && col.min !== undefined && col.max !== undefined
                          ? `${col.min.toFixed(2)} – ${col.max.toFixed(2)} (mean ${col.mean?.toFixed(2)})`
                          : col.sampleValues.join(', ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h4 className="text-sm font-semibold text-slate-900">Automated Cleaning Settings</h4>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-xs font-medium text-slate-600">
                Missing Numeric Values
                <select
                  value={cleaningOptions.missingNumericStrategy}
                  onChange={(e) =>
                    onChangeCleaningOptions({
                      ...cleaningOptions,
                      missingNumericStrategy: e.target.value as CleaningOptions['missingNumericStrategy'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="median">Impute Median (Recommended)</option>
                  <option value="mean">Impute Mean</option>
                  <option value="drop">Drop Incomplete Rows</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600">
                IQR Outlier Strategy
                <select
                  value={cleaningOptions.outlierStrategy}
                  onChange={(e) =>
                    onChangeCleaningOptions({
                      ...cleaningOptions,
                      outlierStrategy: e.target.value as CleaningOptions['outlierStrategy'],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="cap">Cap to IQR Bounds (Winsorize)</option>
                  <option value="remove">Remove Outlier Rows</option>
                  <option value="flag_only">Flag Only (Keep Values)</option>
                </select>
              </label>

              <label className="flex items-center gap-2.5 pt-5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={cleaningOptions.removeDuplicates}
                  onChange={(e) =>
                    onChangeCleaningOptions({
                      ...cleaningOptions,
                      removeDuplicates: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>Remove duplicate rows</span>
              </label>

              <label className="flex items-center gap-2.5 pt-5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={cleaningOptions.normalizeNumericPreview}
                  onChange={(e) =>
                    onChangeCleaningOptions({
                      ...cleaningOptions,
                      normalizeNumericPreview: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>Compute [0–1] scaling preview</span>
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onRunCleaning();
                  setStatusMessage('Automated data cleaning completed. Ready to download or train XGBoost.');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                <span>Run Automated Data Cleaning</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {cleanedDataset && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Data Cleaning Summary & Export
                </h3>
                <span className="text-xs font-semibold text-emerald-700">
                  · Status: {cleanedDataset.cleaningReport.cleaningStatus}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Completeness improved from {cleanedDataset.cleaningReport.completenessBeforePct}% to{' '}
                {cleanedDataset.cleaningReport.completenessAfterPct}%
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-emerald-700" />
                <span>Download Cleaned CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Download Cleaned Excel (.xlsx)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">Original Records</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {cleanedDataset.cleaningReport.originalRowCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">Cleaned Records</p>
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                {cleanedDataset.cleaningReport.cleanedRowCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">Missing Handled</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {cleanedDataset.cleaningReport.missingValuesHandled}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">Duplicates Removed</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {cleanedDataset.cleaningReport.duplicatesRemoved}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">Invalid Fixed</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {cleanedDataset.cleaningReport.invalidRecordsHandled}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <p className="text-xs text-slate-500">IQR Outliers</p>
              <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {cleanedDataset.cleaningReport.outliersDetected}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {(
              [
                ['cleaned', 'Cleaned Dataset Preview'],
                ['comparison', 'Before vs After Comparison'],
                ['columns', 'Column Cleaning Audit'],
                ...(cleanedDataset.normalizedRows
                  ? ([['normalized', 'Normalized [0–1] Preview']] as const)
                  : []),
              ] as Array<[InspectorView, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setInspectorView(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  inspectorView === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {inspectorView === 'cleaned' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    {cleanedDataset.headers.map((h) => (
                      <th key={h} className="py-2 pr-4 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {cleanedDataset.rows.slice(0, 15).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 text-slate-400">{idx + 1}</td>
                      {cleanedDataset.headers.map((h) => (
                        <td key={h} className="py-2 pr-4 text-slate-800 whitespace-nowrap">
                          {row[h] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">
                Showing first 15 of {cleanedDataset.rows.length} cleaned records.
              </p>
            </div>
          )}

          {inspectorView === 'comparison' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-semibold text-slate-600">
                  Before Cleaning (First 8 Raw Rows)
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        {cleanedDataset.headers.slice(0, 6).map((h) => (
                          <th key={h} className="px-2.5 py-2 font-semibold whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {cleanedDataset.cleaningReport.beforePreview.map((r, i) => (
                        <tr key={i}>
                          {cleanedDataset.headers.slice(0, 6).map((h) => (
                            <td key={h} className="px-2.5 py-1.5 text-slate-700 whitespace-nowrap">
                              {r[h] === null || r[h] === '' ? (
                                <span className="text-red-600">MISSING</span>
                              ) : (
                                String(r[h])
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold text-emerald-700">
                  After Cleaning (First 8 Cleaned Rows)
                </h4>
                <div className="overflow-x-auto rounded-lg border border-emerald-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-emerald-200 bg-emerald-50/70 text-emerald-900">
                        {cleanedDataset.headers.slice(0, 6).map((h) => (
                          <th key={h} className="px-2.5 py-2 font-semibold whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {cleanedDataset.cleaningReport.afterPreview.map((r, i) => (
                        <tr key={i}>
                          {cleanedDataset.headers.slice(0, 6).map((h) => (
                            <td key={h} className="px-2.5 py-1.5 text-slate-800 whitespace-nowrap">
                              {String(r[h] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {inspectorView === 'columns' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Column</th>
                    <th className="py-2 pr-4 font-semibold">Type</th>
                    <th className="py-2 pr-4 text-right font-semibold">Missing Imputed</th>
                    <th className="py-2 pr-4 text-right font-semibold">Invalid / Format Fixed</th>
                    <th className="py-2 pr-4 text-right font-semibold">Outliers Detected</th>
                    <th className="py-2 text-right font-semibold">Outliers Adjusted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {cleanedDataset.cleaningReport.columnStats.map((st) => (
                    <tr key={st.column}>
                      <td className="py-2 pr-4 font-sans font-medium text-slate-900">
                        {st.column}
                      </td>
                      <td className="py-2 pr-4 text-slate-600">{st.originalType}</td>
                      <td className="py-2 pr-4 text-right text-slate-800">{st.missingImputed}</td>
                      <td className="py-2 pr-4 text-right text-slate-800">{st.invalidFixed}</td>
                      <td className="py-2 pr-4 text-right text-slate-800">{st.outliersDetected}</td>
                      <td className="py-2 text-right text-slate-800">{st.outliersAdjusted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {inspectorView === 'normalized' && cleanedDataset.normalizedRows && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    {cleanedDataset.headers.map((h) => (
                      <th key={h} className="py-2 pr-4 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {cleanedDataset.normalizedRows.slice(0, 12).map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 text-slate-400">{idx + 1}</td>
                      {cleanedDataset.headers.map((h) => (
                        <td key={h} className="py-2 pr-4 text-slate-800 whitespace-nowrap">
                          {typeof row[h] === 'number' ? (row[h] as number).toFixed(4) : row[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
