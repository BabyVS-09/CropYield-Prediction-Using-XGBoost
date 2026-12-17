import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  CropHealthResult,
  CropIdentificationResult,
  DataRow,
  DiseaseDetectionResult,
} from '../types/agriculture';

function sanitizeFilenamePart(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'CropYield';
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildStyledWorksheet(headers: string[], rows: DataRow[]): XLSX.WorkSheet {
  const aoa: Array<Array<string | number>> = [
    headers,
    ...rows.map((row) =>
      headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        if (typeof val === 'number') return Number.isFinite(val) ? val : '';
        return String(val);
      })
    ),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Compute professional column widths from header + content lengths
  ws['!cols'] = headers.map((header, colIdx) => {
    let maxLen = header.length;
    const sampleLimit = Math.min(aoa.length, 250);
    for (let r = 1; r < sampleLimit; r++) {
      const cellVal = aoa[r][colIdx];
      const strLen = String(cellVal ?? '').length;
      if (strLen > maxLen) maxLen = strLen;
    }
    return { wch: Math.min(Math.max(maxLen + 4, 12), 42) };
  });

  // Freeze header row (row 1)
  ws['!views'] = [
    {
      state: 'frozen',
      xSplit: 0,
      ySplit: 1,
      topLeftCell: 'A2',
      activePane: 'bottomLeft',
    },
  ];

  // AutoFilter on header row
  if (headers.length > 0 && aoa.length > 1) {
    const endCol = XLSX.utils.encode_col(headers.length - 1);
    ws['!autofilter'] = { ref: `A1:${endCol}${aoa.length}` };
  }

  // Bold header cells where supported
  for (let c = 0; c < headers.length; c++) {
    const cellAddress = XLSX.utils.encode_cell({ r: 0, c });
    const cell = ws[cellAddress];
    if (cell) {
      cell.s = {
        font: { bold: true, color: { rgb: '064E3B' } },
        fill: { fgColor: { rgb: 'ECFDF5' } },
      };
    }
  }

  return ws;
}

export function exportCleanedCSV(cleaned: CleanedDataset): string {
  const csv = Papa.unparse({
    fields: cleaned.headers,
    data: cleaned.rows.map((r) => cleaned.headers.map((h) => r[h] ?? '')),
  });
  const filename = `Cleaned_${sanitizeFilenamePart(cleaned.name)}_Dataset.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(blob, filename);
  return filename;
}

export function exportCleanedExcel(cleaned: CleanedDataset): string {
  const wb = XLSX.utils.book_new();
  const ws = buildStyledWorksheet(cleaned.headers, cleaned.rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Cleaned Dataset');

  const summaryRows: DataRow[] = [
    { Metric: 'Dataset Name', Value: cleaned.name },
    { Metric: 'Target Column', Value: cleaned.targetColumn },
    { Metric: 'Original Record Count', Value: cleaned.cleaningReport.originalRowCount },
    { Metric: 'Cleaned Record Count', Value: cleaned.cleaningReport.cleanedRowCount },
    { Metric: 'Missing Values Handled', Value: cleaned.cleaningReport.missingValuesHandled },
    { Metric: 'Duplicate Records Removed', Value: cleaned.cleaningReport.duplicatesRemoved },
    { Metric: 'Invalid Records Handled', Value: cleaned.cleaningReport.invalidRecordsHandled },
    { Metric: 'Outliers Detected', Value: cleaned.cleaningReport.outliersDetected },
    { Metric: 'Completeness Before (%)', Value: cleaned.cleaningReport.completenessBeforePct },
    { Metric: 'Completeness After (%)', Value: cleaned.cleaningReport.completenessAfterPct },
    { Metric: 'Cleaning Status', Value: cleaned.cleaningReport.cleaningStatus },
  ];
  const summaryWs = buildStyledWorksheet(['Metric', 'Value'], summaryRows);
  XLSX.utils.book_append_sheet(wb, summaryWs, 'Cleaning Summary');

  const filename = `Cleaned_${sanitizeFilenamePart(cleaned.name)}_Dataset.xlsx`;
  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(blob, filename);
  return filename;
}

export function exportBatchPredictionsCSV(summary: BatchPredictionSummary): string {
  const headers = ['Row_Number', 'Prediction_Status', ...summary.columns, 'Predicted_Yield'];
  if (summary.hasActualTarget) {
    headers.push('Actual_Yield', 'Residual_Error');
  }
  headers.push('Skip_Reason');

  const rows = summary.rows.map((r) => {
    const out: Record<string, string | number> = {
      Row_Number: r.rowNumber,
      Prediction_Status: r.status === 'predicted' ? 'Predicted' : 'Skipped',
    };
    for (const col of summary.columns) {
      out[col] = r.originalData[col] ?? '';
    }
    out.Predicted_Yield = r.predictedYield ?? '';
    if (summary.hasActualTarget) {
      out.Actual_Yield = r.actualYield ?? '';
      out.Residual_Error = r.error ?? '';
    }
    out.Skip_Reason = r.skipReason ?? '';
    return out;
  });

  const csv = Papa.unparse({ fields: headers, data: rows });
  const filename = `Batch_Predictions_${sanitizeFilenamePart(summary.datasetName)}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(blob, filename);
  return filename;
}

export function exportBatchPredictionsExcel(summary: BatchPredictionSummary): string {
  const headers = ['Row_Number', 'Prediction_Status', ...summary.columns, 'Predicted_Yield'];
  if (summary.hasActualTarget) {
    headers.push('Actual_Yield', 'Residual_Error');
  }
  headers.push('Skip_Reason');

  const dataRows: DataRow[] = summary.rows.map((r) => {
    const out: DataRow = {
      Row_Number: r.rowNumber,
      Prediction_Status: r.status === 'predicted' ? 'Predicted' : 'Skipped',
    };
    for (const col of summary.columns) {
      out[col] = r.originalData[col] ?? null;
    }
    out.Predicted_Yield = r.predictedYield;
    if (summary.hasActualTarget) {
      out.Actual_Yield = r.actualYield;
      out.Residual_Error = r.error;
    }
    out.Skip_Reason = r.skipReason ?? '';
    return out;
  });

  const wb = XLSX.utils.book_new();
  const ws = buildStyledWorksheet(headers, dataRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Batch Predictions');

  const statsRows: DataRow[] = [
    { Metric: 'Dataset', Value: summary.datasetName },
    { Metric: 'Total Records', Value: summary.totalRecords },
    { Metric: 'Successful Predictions', Value: summary.successfulPredictions },
    { Metric: 'Skipped / Invalid Records', Value: summary.skippedRecords },
    { Metric: `Average Predicted Yield (${summary.yieldUnit})`, Value: summary.avgPredictedYield ?? 'N/A' },
    { Metric: `Minimum Predicted Yield (${summary.yieldUnit})`, Value: summary.minPredictedYield ?? 'N/A' },
    { Metric: `Maximum Predicted Yield (${summary.yieldUnit})`, Value: summary.maxPredictedYield ?? 'N/A' },
  ];
  if (summary.evaluationMetrics) {
    statsRows.push(
      { Metric: 'Evaluation MAE', Value: summary.evaluationMetrics.mae },
      { Metric: 'Evaluation RMSE', Value: summary.evaluationMetrics.rmse },
      { Metric: 'Evaluation R2', Value: summary.evaluationMetrics.r2 }
    );
  }
  const statsWs = buildStyledWorksheet(['Metric', 'Value'], statsRows);
  XLSX.utils.book_append_sheet(wb, statsWs, 'Prediction Summary');

  const filename = `Batch_Predictions_${sanitizeFilenamePart(summary.datasetName)}.xlsx`;
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(blob, filename);
  return filename;
}

export function exportCropIdResults(
  results: CropIdentificationResult[],
  format: 'csv' | 'xlsx'
): string {
  const headers = [
    'File_Name',
    'Predicted_Crop',
    'Confidence_Pct',
    'Status',
    'Model_Architecture',
    'Input_Tensor',
    'Inference_Time_ms',
    'Analyzed_At',
  ];
  const rows: DataRow[] = results.map((r) => ({
    File_Name: r.fileName,
    Predicted_Crop: r.predictedCrop,
    Confidence_Pct: r.confidencePct,
    Status: r.isLowConfidence ? 'Low Confidence' : 'Identified',
    Model_Architecture: r.modelArchitecture,
    Input_Tensor: `${r.preprocessing.targetWidth}x${r.preprocessing.targetHeight}`,
    Inference_Time_ms: r.inferenceTimeMs,
    Analyzed_At: r.analyzedAt,
  }));

  if (format === 'csv') {
    const csv = Papa.unparse({ fields: headers, data: rows });
    const filename = 'Crop_Identification_Results.csv';
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildStyledWorksheet(headers, rows), 'Crop Identification');
  const filename = 'Crop_Identification_Results.xlsx';
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerBrowserDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
  return filename;
}

export function exportDiseaseResults(
  results: DiseaseDetectionResult[],
  format: 'csv' | 'xlsx'
): string {
  const headers = [
    'File_Name',
    'Detected_Condition',
    'Healthy_Leaf',
    'Confidence_Pct',
    'Confidence_Flag',
    'Pathogen_Type',
    'Inference_Time_ms',
    'Analyzed_At',
  ];
  const rows: DataRow[] = results.map((r) => ({
    File_Name: r.fileName,
    Detected_Condition: r.predictedClass,
    Healthy_Leaf: r.isHealthy ? 'Yes' : 'No',
    Confidence_Pct: r.confidencePct,
    Confidence_Flag: r.isUnknownOrLowConfidence ? 'Unknown / Low Confidence' : 'Confirmed',
    Pathogen_Type: r.diseaseInfo?.pathogenType ?? (r.isHealthy ? 'None' : 'N/A'),
    Inference_Time_ms: r.inferenceTimeMs,
    Analyzed_At: r.analyzedAt,
  }));

  if (format === 'csv') {
    const csv = Papa.unparse({ fields: headers, data: rows });
    const filename = 'Crop_Disease_Detection_Results.csv';
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildStyledWorksheet(headers, rows), 'Disease Detection');
  const filename = 'Crop_Disease_Detection_Results.xlsx';
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerBrowserDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
  return filename;
}

export function exportHealthResults(
  results: CropHealthResult[],
  format: 'csv' | 'xlsx'
): string {
  const headers = [
    'File_Name',
    'Health_Classification',
    'Raw_Model_Label',
    'Confidence_Pct',
    'Inference_Time_ms',
    'Analyzed_At',
  ];
  const rows: DataRow[] = results.map((r) => ({
    File_Name: r.fileName,
    Health_Classification: r.healthStatus,
    Raw_Model_Label: r.rawPredictedLabel,
    Confidence_Pct: r.confidencePct,
    Inference_Time_ms: r.inferenceTimeMs,
    Analyzed_At: r.analyzedAt,
  }));

  if (format === 'csv') {
    const csv = Papa.unparse({ fields: headers, data: rows });
    const filename = 'Crop_Health_Analysis_Results.csv';
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildStyledWorksheet(headers, rows), 'Crop Health');
  const filename = 'Crop_Health_Analysis_Results.xlsx';
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerBrowserDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
  return filename;
}

export { buildStyledWorksheet, sanitizeFilenamePart, triggerBrowserDownload };
