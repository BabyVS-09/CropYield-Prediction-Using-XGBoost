import React, { useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  exportBatchPredictionsCSV,
  exportCleanedCSV,
  exportCleanedExcel,
} from '../services/excelExport';
import {
  generateComprehensiveExcelReport,
  generateComprehensivePdfReport,
} from '../services/reportGenerator';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  CropHealthResult,
  CropIdentificationResult,
  DiseaseDetectionResult,
  SinglePredictionResult,
  TrainedXGBoostModel,
} from '../types/agriculture';

interface ReportsTabProps {
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  singlePrediction: SinglePredictionResult | null;
  batchSummary: BatchPredictionSummary | null;
  cropIdResults: CropIdentificationResult[];
  diseaseResults: DiseaseDetectionResult[];
  healthResults: CropHealthResult[];
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  cleanedDataset,
  trainedModel,
  singlePrediction,
  batchSummary,
  cropIdResults,
  diseaseResults,
  healthResults,
}) => {
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const payload = {
    dataset: cleanedDataset,
    model: trainedModel,
    singlePrediction,
    batchSummary,
    cropIdResults,
    diseaseResults,
    healthResults,
  };

  const sections = [
    {
      label: 'Dataset Info & Cleaning Summary',
      ready: Boolean(cleanedDataset),
      detail: cleanedDataset
        ? `${cleanedDataset.cleaningReport.cleanedRowCount} cleaned rows · ${cleanedDataset.name}`
        : 'Upload and clean a dataset',
    },
    {
      label: 'XGBoost Evaluation Metrics & Feature Importance',
      ready: Boolean(trainedModel),
      detail: trainedModel
        ? `R² ${trainedModel.metrics.r2.toFixed(3)} · RMSE ${trainedModel.metrics.rmse} ${trainedModel.yieldUnit}`
        : 'Train XGBoost model',
    },
    {
      label: 'Single-Record Yield Forecast',
      ready: Boolean(singlePrediction),
      detail: singlePrediction
        ? `${singlePrediction.predictedYield.toFixed(2)} ${singlePrediction.yieldUnit}`
        : 'Optional single-record run',
    },
    {
      label: 'Batch Yield Prediction Summary',
      ready: Boolean(batchSummary),
      detail: batchSummary
        ? `${batchSummary.successfulPredictions}/${batchSummary.totalRecords} rows predicted`
        : 'Optional batch CSV prediction run',
    },
    {
      label: 'Crop Identification Vision Results',
      ready: cropIdResults.length > 0,
      detail: `${cropIdResults.length} image result(s)`,
    },
    {
      label: 'Disease Detection Results',
      ready: diseaseResults.length > 0,
      detail: `${diseaseResults.length} leaf result(s)`,
    },
    {
      label: 'Crop Health Analysis Results',
      ready: healthResults.length > 0,
      detail: `${healthResults.length} health classification(s)`,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Comprehensive Report Generation &amp; Data Exports
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Export complete analytical deliverables in PDF, multi-sheet Excel (.xlsx), or CSV
            formats using actual session datasets, XGBoost metrics, batch forecasts, and vision
            results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const fn = generateComprehensivePdfReport(payload);
              setDownloadNote(`Generated comprehensive PDF report: ${fn}`);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>Download Full Report (PDF)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const fn = generateComprehensiveExcelReport(payload);
              setDownloadNote(`Generated multi-sheet Excel workbook: ${fn}`);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Download Full Workbook (.xlsx)</span>
          </button>

          {cleanedDataset && (
            <>
              <button
                type="button"
                onClick={() => {
                  const fn = exportCleanedCSV(cleanedDataset);
                  setDownloadNote(`Downloaded cleaned CSV: ${fn}`);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-emerald-700" />
                <span>Cleaned CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = exportCleanedExcel(cleanedDataset);
                  setDownloadNote(`Downloaded cleaned Excel: ${fn}`);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-emerald-700" />
                <span>Cleaned Excel</span>
              </button>
            </>
          )}

          {batchSummary && (
            <button
              type="button"
              onClick={() => {
                const fn = exportBatchPredictionsCSV(batchSummary);
                setDownloadNote(`Downloaded batch predictions CSV: ${fn}`);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-emerald-700" />
              <span>Batch Predictions CSV</span>
            </button>
          )}
        </div>

        {downloadNote && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{downloadNote}</span>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Report Section Readiness
        </h3>
        <div className="mt-4 divide-y divide-slate-100">
          {sections.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-medium text-slate-900">{s.label}</p>
                <p className="text-xs text-slate-500">{s.detail}</p>
              </div>
              <span
                className={`text-xs font-semibold ${
                  s.ready ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {s.ready ? 'Included' : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
