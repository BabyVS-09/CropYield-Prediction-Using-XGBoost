import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { buildStyledWorksheet, sanitizeFilenamePart, triggerBrowserDownload } from './excelExport';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  CropHealthResult,
  CropIdentificationResult,
  DataRow,
  DiseaseDetectionResult,
  SinglePredictionResult,
  TrainedXGBoostModel,
} from '../types/agriculture';

export interface ComprehensiveReportPayload {
  dataset: CleanedDataset | null;
  model: TrainedXGBoostModel | null;
  singlePrediction: SinglePredictionResult | null;
  batchSummary: BatchPredictionSummary | null;
  cropIdResults: CropIdentificationResult[];
  diseaseResults: DiseaseDetectionResult[];
  healthResults: CropHealthResult[];
}

export function generateComprehensiveExcelReport(payload: ComprehensiveReportPayload): string {
  const wb = XLSX.utils.book_new();
  const baseName = payload.dataset ? sanitizeFilenamePart(payload.dataset.name) : 'CropYield_AI';

  // Overview Sheet
  const overviewRows: DataRow[] = [
    { Section: 'Project Title', Detail: 'An XGBoost-Based Predictive Framework for Crop Yield Estimation' },
    { Section: 'Report Generated At', Detail: new Date().toLocaleString() },
    { Section: 'Active Dataset', Detail: payload.dataset?.name ?? 'None loaded' },
    { Section: 'Original Records', Detail: payload.dataset?.cleaningReport.originalRowCount ?? 'N/A' },
    { Section: 'Cleaned Records', Detail: payload.dataset?.cleaningReport.cleanedRowCount ?? 'N/A' },
    { Section: 'XGBoost Model Status', Detail: payload.model ? 'Trained' : 'Not Trained' },
    { Section: 'Test R2 Score', Detail: payload.model ? payload.model.metrics.r2 : 'N/A' },
    { Section: 'Test RMSE', Detail: payload.model ? `${payload.model.metrics.rmse} ${payload.model.yieldUnit}` : 'N/A' },
    { Section: 'Test MAE', Detail: payload.model ? `${payload.model.metrics.mae} ${payload.model.yieldUnit}` : 'N/A' },
    { Section: 'Batch Predictions Run', Detail: payload.batchSummary ? `${payload.batchSummary.successfulPredictions} / ${payload.batchSummary.totalRecords}` : 'None' },
    { Section: 'Crop ID Images Analyzed', Detail: payload.cropIdResults.length },
    { Section: 'Disease Images Analyzed', Detail: payload.diseaseResults.length },
    { Section: 'Crop Health Images Analyzed', Detail: payload.healthResults.length },
  ];
  XLSX.utils.book_append_sheet(wb, buildStyledWorksheet(['Section', 'Detail'], overviewRows), 'Executive Summary');

  if (payload.dataset) {
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(payload.dataset.headers, payload.dataset.rows),
      'Cleaned Dataset'
    );
  }

  if (payload.model) {
    const fiRows: DataRow[] = payload.model.featureImportance.map((f, idx) => ({
      Rank: idx + 1,
      Feature: f.feature,
      Agronomic_Role: f.role,
      Gain_Importance_Pct: f.gainImportancePct,
      Split_Count: f.splitCount,
      Relationship: f.directionHint,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(
        ['Rank', 'Feature', 'Agronomic_Role', 'Gain_Importance_Pct', 'Split_Count', 'Relationship'],
        fiRows
      ),
      'Feature Importance'
    );
  }

  if (payload.batchSummary) {
    const batchHeaders = ['Row_Number', 'Status', ...payload.batchSummary.columns, 'Predicted_Yield'];
    const batchRows: DataRow[] = payload.batchSummary.rows.map((r) => {
      const row: DataRow = {
        Row_Number: r.rowNumber,
        Status: r.status,
        Predicted_Yield: r.predictedYield,
      };
      for (const col of payload.batchSummary!.columns) {
        row[col] = r.originalData[col] ?? null;
      }
      return row;
    });
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(batchHeaders, batchRows),
      'Batch Predictions'
    );
  }

  if (payload.cropIdResults.length > 0) {
    const rows: DataRow[] = payload.cropIdResults.map((r) => ({
      File: r.fileName,
      Predicted_Crop: r.predictedCrop,
      Confidence_Pct: r.confidencePct,
      Architecture: r.modelArchitecture,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(['File', 'Predicted_Crop', 'Confidence_Pct', 'Architecture'], rows),
      'Crop Identification'
    );
  }

  if (payload.diseaseResults.length > 0) {
    const rows: DataRow[] = payload.diseaseResults.map((r) => ({
      File: r.fileName,
      Condition: r.predictedClass,
      Healthy: r.isHealthy ? 'Yes' : 'No',
      Confidence_Pct: r.confidencePct,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(['File', 'Condition', 'Healthy', 'Confidence_Pct'], rows),
      'Disease Detection'
    );
  }

  if (payload.healthResults.length > 0) {
    const rows: DataRow[] = payload.healthResults.map((r) => ({
      File: r.fileName,
      Health_Status: r.healthStatus,
      Raw_Label: r.rawPredictedLabel,
      Confidence_Pct: r.confidencePct,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildStyledWorksheet(['File', 'Health_Status', 'Raw_Label', 'Confidence_Pct'], rows),
      'Crop Health'
    );
  }

  const filename = `CropYieldAI_Comprehensive_Report_${baseName}.xlsx`;
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerBrowserDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
  return filename;
}

export function generateComprehensivePdfReport(payload: ComprehensiveReportPayload): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let cursorY = 18;

  // Title banner
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('CropYield AI — Agricultural Analytics & Prediction Report', 14, 14);
  doc.setFontSize(9.5);
  doc.setTextColor(209, 250, 229);
  doc.text('An XGBoost-Based Predictive Framework for Crop Yield Estimation', 14, 21);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

  cursorY = 40;
  doc.setTextColor(15, 23, 42);

  // 1. Dataset & Cleaning Summary
  doc.setFontSize(12);
  doc.text('1. Dataset & Automated Data Cleaning Summary', 14, cursorY);
  cursorY += 4;

  if (payload.dataset) {
    const rep = payload.dataset.cleaningReport;
    autoTable(doc, {
      startY: cursorY,
      head: [['Metric', 'Value']],
      body: [
        ['Dataset Name', payload.dataset.name],
        ['Target Yield Column', `${payload.dataset.targetColumn} (${payload.dataset.yieldUnit})`],
        ['Original Record Count', String(rep.originalRowCount)],
        ['Cleaned Record Count', String(rep.cleanedRowCount)],
        ['Missing Values Handled', String(rep.missingValuesHandled)],
        ['Duplicate Records Removed', String(rep.duplicatesRemoved)],
        ['Invalid Records Fixed', String(rep.invalidRecordsHandled)],
        ['Outliers Detected (IQR)', String(rep.outliersDetected)],
        ['Data Completeness', `${rep.completenessBeforePct}% -> ${rep.completenessAfterPct}%`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [4, 120, 87] },
      styles: { fontSize: 9 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFontSize(9.5);
    doc.text('No dataset loaded.', 14, cursorY + 5);
    cursorY += 12;
  }

  // 2. XGBoost Evaluation & Feature Importance
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFontSize(12);
  doc.text('2. XGBoost Regression Performance & Feature Importance', 14, cursorY);
  cursorY += 4;

  if (payload.model) {
    const m = payload.model;
    autoTable(doc, {
      startY: cursorY,
      head: [['Evaluation Metric', 'Test Set', 'Training Set']],
      body: [
        ['MAE', `${m.metrics.mae} ${m.yieldUnit}`, `${m.metrics.trainMae} ${m.yieldUnit}`],
        ['RMSE', `${m.metrics.rmse} ${m.yieldUnit}`, `${m.metrics.trainRmse} ${m.yieldUnit}`],
        ['R² Score', m.metrics.r2.toFixed(4), m.metrics.trainR2.toFixed(4)],
        ['Sample Count', String(m.testRowCount), String(m.trainRowCount)],
      ],
      theme: 'grid',
      headStyles: { fillColor: [4, 120, 87] },
      styles: { fontSize: 9 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

    autoTable(doc, {
      startY: cursorY,
      head: [['Rank', 'Feature', 'Gain Share (%)', 'Splits', 'Relationship']],
      body: m.featureImportance.slice(0, 10).map((f, idx) => [
        String(idx + 1),
        f.feature,
        `${f.gainImportancePct.toFixed(1)}%`,
        String(f.splitCount),
        f.directionHint,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [6, 78, 59] },
      styles: { fontSize: 8.5 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFontSize(9.5);
    doc.text('XGBoost model has not been trained yet.', 14, cursorY + 5);
    cursorY += 12;
  }

  // 3. Single & Batch Yield Prediction Summary
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFontSize(12);
  doc.text('3. Single & Batch Yield Prediction Results', 14, cursorY);
  cursorY += 4;

  const predBody: string[][] = [];
  if (payload.singlePrediction) {
    predBody.push([
      'Latest Single-Record Forecast',
      `${payload.singlePrediction.predictedYield} ${payload.singlePrediction.yieldUnit} (95% band ~ ${payload.singlePrediction.confidenceBandLow}–${payload.singlePrediction.confidenceBandHigh})`,
    ]);
  }
  if (payload.batchSummary) {
    const b = payload.batchSummary;
    predBody.push([
      `Batch Dataset (${b.datasetName})`,
      `${b.successfulPredictions} predicted / ${b.skippedRecords} skipped of ${b.totalRecords} total`,
    ]);
    predBody.push([
      'Batch Yield Range & Average',
      `Avg: ${b.avgPredictedYield ?? 'N/A'} | Min: ${b.minPredictedYield ?? 'N/A'} | Max: ${b.maxPredictedYield ?? 'N/A'} ${b.yieldUnit}`,
    ]);
    if (b.evaluationMetrics) {
      predBody.push([
        'Batch Evaluation vs Actual Target',
        `MAE=${b.evaluationMetrics.mae}, RMSE=${b.evaluationMetrics.rmse}, R²=${b.evaluationMetrics.r2}`,
      ]);
    }
  }

  if (predBody.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      head: [['Prediction Type', 'Result Summary']],
      body: predBody,
      theme: 'grid',
      headStyles: { fillColor: [4, 120, 87] },
      styles: { fontSize: 9 },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  } else {
    doc.setFontSize(9.5);
    doc.text('No single or batch yield predictions executed in this session.', 14, cursorY + 5);
    cursorY += 12;
  }

  // 4. Image Analysis Results
  if (
    payload.cropIdResults.length > 0 ||
    payload.diseaseResults.length > 0 ||
    payload.healthResults.length > 0
  ) {
    if (cursorY > 230) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFontSize(12);
    doc.text('4. Crop Vision & Leaf Analysis Results', 14, cursorY);
    cursorY += 4;

    const visionRows: string[][] = [
      ...payload.cropIdResults.map((r) => [
        'Crop Identification',
        r.fileName,
        r.predictedCrop,
        `${r.confidencePct}%`,
      ]),
      ...payload.diseaseResults.map((r) => [
        'Disease Detection',
        r.fileName,
        r.predictedClass,
        `${r.confidencePct}%`,
      ]),
      ...payload.healthResults.map((r) => [
        'Crop Health',
        r.fileName,
        r.healthStatus,
        `${r.confidencePct}%`,
      ]),
    ];

    autoTable(doc, {
      startY: cursorY,
      head: [['Module', 'Image File', 'Prediction', 'Confidence']],
      body: visionRows,
      theme: 'striped',
      headStyles: { fillColor: [6, 78, 59] },
      styles: { fontSize: 8.5 },
    });
  }

  const baseName = payload.dataset ? sanitizeFilenamePart(payload.dataset.name) : 'CropYield_AI';
  const filename = `CropYieldAI_Report_${baseName}.pdf`;
  doc.save(filename);
  return filename;
}
