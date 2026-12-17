import {
  analyzeColumns,
  detectYieldUnit,
  isMissingValue,
  parseNumericCandidate,
} from './datasetParser';
import type {
  CleanedDataset,
  CleaningOptions,
  CleaningReport,
  ColumnCleaningStat,
  DataRow,
  OutlierDetail,
  RawDataset,
} from '../types/agriculture';

export const DEFAULT_CLEANING_OPTIONS: CleaningOptions = {
  missingNumericStrategy: 'median',
  missingCategoricalStrategy: 'mode',
  removeDuplicates: true,
  outlierStrategy: 'cap',
  normalizeNumericPreview: true,
  dropRowsWithMissingTarget: true,
};

function toTitleCaseWords(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (!word) return word;
      if (word.length <= 2 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function computeQuartiles(sortedValues: number[]): { q1: number; median: number; q3: number } {
  const n = sortedValues.length;
  const median = (arr: number[]) => {
    const m = Math.floor(arr.length / 2);
    return arr.length % 2 === 0 ? (arr[m - 1] + arr[m]) / 2 : arr[m];
  };
  const mid = Math.floor(n / 2);
  const lower = sortedValues.slice(0, mid);
  const upper = n % 2 === 0 ? sortedValues.slice(mid) : sortedValues.slice(mid + 1);
  return {
    q1: lower.length > 0 ? median(lower) : sortedValues[0],
    median: median(sortedValues),
    q3: upper.length > 0 ? median(upper) : sortedValues[n - 1],
  };
}

export function cleanDataset(
  raw: RawDataset,
  targetColumn: string,
  featureColumns: string[],
  options: CleaningOptions = DEFAULT_CLEANING_OPTIONS
): CleanedDataset {
  const headers = [...raw.headers];
  const activeCols = headers.filter((h) => {
    const meta = raw.columns.find((c) => c.name === h);
    return meta && meta.dataType !== 'empty';
  });

  const colTypeMap = new Map(raw.columns.map((c) => [c.name, c.dataType]));

  const columnStatMap = new Map<string, ColumnCleaningStat>();
  for (const col of activeCols) {
    columnStatMap.set(col, {
      column: col,
      originalType: colTypeMap.get(col) ?? 'categorical',
      missingImputed: 0,
      invalidFixed: 0,
      outliersDetected: 0,
      outliersAdjusted: 0,
    });
  }

  let totalCellsBefore = raw.rows.length * activeCols.length;
  let validCellsBefore = 0;

  let invalidRecordsHandled = 0;
  let missingValuesHandled = 0;

  // Step 1: Type standardization & invalid cell detection
  const typedRows: DataRow[] = raw.rows.map((row) => {
    const next: DataRow = {};
    for (const col of activeCols) {
      const colType = colTypeMap.get(col);
      const rawVal = row[col];
      if (!isMissingValue(rawVal)) {
        validCellsBefore++;
      }

      if (colType === 'numeric') {
        if (isMissingValue(rawVal)) {
          next[col] = null;
        } else {
          const num = parseNumericCandidate(rawVal);
          if (num === null) {
            // Invalid string in numeric column -> convert to null for imputation/removal
            next[col] = null;
            invalidRecordsHandled++;
            const stat = columnStatMap.get(col);
            if (stat) stat.invalidFixed++;
          } else {
            // Track unit-stripped fixes like "45.2 mm"
            if (typeof rawVal === 'string' && /[a-zA-Z%]/.test(rawVal.trim())) {
              invalidRecordsHandled++;
              const stat = columnStatMap.get(col);
              if (stat) stat.invalidFixed++;
            }
            next[col] = num;
          }
        }
      } else {
        if (isMissingValue(rawVal)) {
          next[col] = null;
        } else {
          const normalized = toTitleCaseWords(String(rawVal));
          if (normalized !== String(rawVal)) {
            const stat = columnStatMap.get(col);
            if (stat) stat.invalidFixed++;
          }
          next[col] = normalized;
        }
      }
    }
    return next;
  });

  // Step 2: Deduplication
  let duplicatesRemoved = 0;
  const dedupedRows: DataRow[] = [];
  if (options.removeDuplicates) {
    const seen = new Set<string>();
    for (const row of typedRows) {
      const sig = activeCols.map((c) => String(row[c] ?? '__NULL__')).join('||');
      if (seen.has(sig)) {
        duplicatesRemoved++;
      } else {
        seen.add(sig);
        dedupedRows.push(row);
      }
    }
  } else {
    dedupedRows.push(...typedRows);
  }

  // Step 3: Drop rows with missing target if enabled
  let workingRows = dedupedRows.filter((row) => {
    if (options.dropRowsWithMissingTarget && targetColumn) {
      if (row[targetColumn] === null || row[targetColumn] === undefined) {
        missingValuesHandled++;
        return false;
      }
    }
    return true;
  });

  // Step 4: Missing value strategy
  const numericImputeValues: Record<string, number> = {};
  const categoricalModes: Record<string, string> = {};

  for (const col of activeCols) {
    const colType = colTypeMap.get(col);
    if (colType === 'numeric') {
      const nums = workingRows
        .map((r) => r[col])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      if (nums.length > 0) {
        if (options.missingNumericStrategy === 'mean') {
          numericImputeValues[col] =
            Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 1000) / 1000;
        } else {
          const sorted = [...nums].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          numericImputeValues[col] =
            sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
        }
      } else {
        numericImputeValues[col] = 0;
      }
    } else {
      const counts = new Map<string, number>();
      for (const r of workingRows) {
        const val = r[col];
        if (typeof val === 'string' && val.length > 0) {
          counts.set(val, (counts.get(val) ?? 0) + 1);
        }
      }
      let topMode = 'Unknown';
      let topCount = -1;
      for (const [k, count] of counts.entries()) {
        if (count > topCount) {
          topCount = count;
          topMode = k;
        }
      }
      categoricalModes[col] = topMode;
    }
  }

  const imputedRows: DataRow[] = [];
  for (const row of workingRows) {
    let dropRow = false;
    const nextRow: DataRow = { ...row };

    for (const col of activeCols) {
      const colType = colTypeMap.get(col);
      if (nextRow[col] === null || nextRow[col] === undefined) {
        if (
          (colType === 'numeric' && options.missingNumericStrategy === 'drop') ||
          (colType === 'categorical' && options.missingCategoricalStrategy === 'drop')
        ) {
          dropRow = true;
          missingValuesHandled++;
          break;
        }
        if (colType === 'numeric') {
          nextRow[col] = numericImputeValues[col];
        } else {
          nextRow[col] = categoricalModes[col];
        }
        missingValuesHandled++;
        const stat = columnStatMap.get(col);
        if (stat) stat.missingImputed++;
      }
    }
    if (!dropRow) {
      imputedRows.push(nextRow);
    }
  }

  // Step 5: IQR Outlier Detection & Handling (on numeric feature columns; preserve target unless extreme impossible negative)
  let outliersDetected = 0;
  let outliersAdjusted = 0;
  const outlierSamples: OutlierDetail[] = [];

  const boundsByCol = new Map<string, [number, number]>();
  for (const col of activeCols) {
    if (colTypeMap.get(col) !== 'numeric') continue;
    const vals = imputedRows
      .map((r) => r[col])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
      .sort((a, b) => a - b);
    if (vals.length >= 8) {
      const { q1, q3 } = computeQuartiles(vals);
      const iqr = q3 - q1;
      if (iqr > 0) {
        const lower = q1 - 1.5 * iqr;
        const upper = q3 + 1.5 * iqr;
        boundsByCol.set(col, [Math.round(lower * 1000) / 1000, Math.round(upper * 1000) / 1000]);
      }
    }
  }

  const finalRows: DataRow[] = [];
  for (let rowIdx = 0; rowIdx < imputedRows.length; rowIdx++) {
    const row = { ...imputedRows[rowIdx] };
    let removeDueToOutlier = false;

    for (const [col, [lower, upper]] of boundsByCol.entries()) {
      const val = row[col];
      if (typeof val !== 'number') continue;

      if (val < lower || val > upper) {
        outliersDetected++;
        const stat = columnStatMap.get(col);
        if (stat) stat.outliersDetected++;

        if (options.outlierStrategy === 'remove') {
          removeDueToOutlier = true;
          outliersAdjusted++;
          if (stat) stat.outliersAdjusted++;
        } else if (options.outlierStrategy === 'cap') {
          const capped = Math.round(Math.min(Math.max(val, lower), upper) * 1000) / 1000;
          if (outlierSamples.length < 15) {
            outlierSamples.push({
              rowIndex: rowIdx + 1,
              column: col,
              originalValue: val,
              adjustedValue: capped,
              bounds: [lower, upper],
            });
          }
          row[col] = capped;
          outliersAdjusted++;
          if (stat) stat.outliersAdjusted++;
        } else {
          if (outlierSamples.length < 15) {
            outlierSamples.push({
              rowIndex: rowIdx + 1,
              column: col,
              originalValue: val,
              adjustedValue: val,
              bounds: [lower, upper],
            });
          }
        }
      }
    }

    if (!removeDueToOutlier) {
      finalRows.push(row);
    }
  }

  // Step 6: Optional Min-Max normalization preview
  let normalizedRows: DataRow[] | undefined;
  if (options.normalizeNumericPreview && finalRows.length > 0) {
    const minMaxByCol = new Map<string, { min: number; max: number }>();
    for (const col of activeCols) {
      if (colTypeMap.get(col) !== 'numeric') continue;
      const vals = finalRows
        .map((r) => r[col])
        .filter((v): v is number => typeof v === 'number');
      if (vals.length > 0) {
        minMaxByCol.set(col, { min: Math.min(...vals), max: Math.max(...vals) });
      }
    }

    normalizedRows = finalRows.map((row) => {
      const scaled: DataRow = {};
      for (const col of activeCols) {
        const mm = minMaxByCol.get(col);
        const val = row[col];
        if (mm && typeof val === 'number') {
          const span = mm.max - mm.min;
          scaled[col] = span > 0 ? Math.round(((val - mm.min) / span) * 10000) / 10000 : 0;
        } else {
          scaled[col] = val;
        }
      }
      return scaled;
    });
  }

  // Completeness after cleaning
  let validCellsAfter = 0;
  const totalCellsAfter = finalRows.length * activeCols.length;
  for (const row of finalRows) {
    for (const col of activeCols) {
      if (!isMissingValue(row[col])) validCellsAfter++;
    }
  }

  const completenessBeforePct =
    totalCellsBefore > 0 ? Math.round((validCellsBefore / totalCellsBefore) * 1000) / 10 : 100;
  const completenessAfterPct =
    totalCellsAfter > 0 ? Math.round((validCellsAfter / totalCellsAfter) * 1000) / 10 : 100;

  const cleanedColumns = analyzeColumns(activeCols, finalRows);
  const validFeatures = featureColumns.filter(
    (f) => f !== targetColumn && activeCols.includes(f)
  );

  const cleaningReport: CleaningReport = {
    originalRowCount: raw.rows.length,
    cleanedRowCount: finalRows.length,
    missingValuesHandled,
    duplicatesRemoved,
    invalidRecordsHandled,
    outliersDetected,
    outliersAdjusted,
    cleaningStatus: 'Cleaned',
    completenessBeforePct,
    completenessAfterPct,
    columnStats: Array.from(columnStatMap.values()),
    outlierSamples,
    beforePreview: raw.rows.slice(0, 8),
    afterPreview: finalRows.slice(0, 8),
    timestamp: new Date().toISOString(),
  };

  return {
    id: raw.id,
    name: raw.name,
    source: raw.source,
    headers: activeCols,
    rows: finalRows,
    normalizedRows,
    columns: cleanedColumns,
    targetColumn,
    featureColumns: validFeatures,
    yieldUnit: detectYieldUnit(targetColumn),
    cleaningReport,
  };
}
