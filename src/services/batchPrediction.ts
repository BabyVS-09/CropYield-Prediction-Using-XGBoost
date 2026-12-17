import { inferAgronomicRole, isMissingValue, parseNumericCandidate } from './datasetParser';
import {
  computeRegressionMetrics,
  encodeRowFeatures,
  predictEncodedVector,
} from './xgboostEngine';
import type {
  BatchPredictionRow,
  BatchPredictionSummary,
  DataRow,
  RawDataset,
  TrainedXGBoostModel,
} from '../types/agriculture';

function normalizeColName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

export function resolveFeatureColumnMapping(
  modelFeatures: string[],
  targetColumn: string,
  datasetHeaders: string[]
): {
  featureMap: Record<string, string | null>;
  matchedTargetColumn: string | null;
  missingRequiredFeatures: string[];
} {
  const featureMap: Record<string, string | null> = {};
  const usedDatasetHeaders = new Set<string>();

  // Identify if dataset contains a column matching the target column (kept strictly for evaluation, NEVER as input!)
  let matchedTargetColumn: string | null = null;
  const normTarget = normalizeColName(targetColumn);
  for (const h of datasetHeaders) {
    if (h === targetColumn || normalizeColName(h) === normTarget) {
      matchedTargetColumn = h;
      usedDatasetHeaders.add(h);
      break;
    }
  }
  if (!matchedTargetColumn) {
    const yieldCandidate = datasetHeaders.find((h) => inferAgronomicRole(h) === 'yield');
    if (yieldCandidate) {
      matchedTargetColumn = yieldCandidate;
      usedDatasetHeaders.add(yieldCandidate);
    }
  }

  for (const feat of modelFeatures) {
    if (feat === targetColumn) {
      featureMap[feat] = null;
      continue;
    }

    // 1. Exact match
    if (datasetHeaders.includes(feat) && !usedDatasetHeaders.has(feat)) {
      featureMap[feat] = feat;
      usedDatasetHeaders.add(feat);
      continue;
    }

    // 2. Normalized string match
    const normFeat = normalizeColName(feat);
    const normMatch = datasetHeaders.find(
      (h) => !usedDatasetHeaders.has(h) && normalizeColName(h) === normFeat
    );
    if (normMatch) {
      featureMap[feat] = normMatch;
      usedDatasetHeaders.add(normMatch);
      continue;
    }

    // 3. Agronomic role match (only if non-'other')
    const featRole = inferAgronomicRole(feat);
    if (featRole !== 'other') {
      const roleMatch = datasetHeaders.find(
        (h) => !usedDatasetHeaders.has(h) && inferAgronomicRole(h) === featRole
      );
      if (roleMatch) {
        featureMap[feat] = roleMatch;
        usedDatasetHeaders.add(roleMatch);
        continue;
      }
    }

    featureMap[feat] = null;
  }

  const missingRequiredFeatures = modelFeatures.filter((f) => featureMap[f] === null);

  return {
    featureMap,
    matchedTargetColumn,
    missingRequiredFeatures,
  };
}

export function runBatchYieldPrediction(
  dataset: RawDataset,
  model: TrainedXGBoostModel,
  explicitMapping?: Record<string, string | null>
): BatchPredictionSummary {
  const autoResolved = resolveFeatureColumnMapping(
    model.featureColumns,
    model.targetColumn,
    dataset.headers
  );

  const featureMap = explicitMapping ?? autoResolved.featureMap;
  const matchedTargetCol = autoResolved.matchedTargetColumn;

  // Prevent target leakage: ensure target column is never mapped as an input feature
  for (const feat of Object.keys(featureMap)) {
    if (matchedTargetCol && featureMap[feat] === matchedTargetCol) {
      featureMap[feat] = null;
    }
  }

  const displayColumns = dataset.headers.filter((h) => h !== matchedTargetCol);
  const rows: BatchPredictionRow[] = [];
  const validPreds: number[] = [];
  const evalActuals: number[] = [];
  const evalPreds: number[] = [];

  for (let i = 0; i < dataset.rows.length; i++) {
    const rawRow = dataset.rows[i];

    // Check required features eligibility
    let skipReason: string | null = null;
    const modelInputRow: DataRow = {};

    for (const modelFeat of model.featureColumns) {
      const sourceCol = featureMap[modelFeat];
      if (!sourceCol) {
        skipReason = `Missing required feature column: ${modelFeat}`;
        break;
      }

      const rawVal = rawRow[sourceCol];
      if (isMissingValue(rawVal)) {
        skipReason = `Missing value in "${sourceCol}"`;
        break;
      }

      if (model.encoder.numericFeatures.includes(modelFeat)) {
        const numVal = parseNumericCandidate(rawVal);
        if (numVal === null) {
          skipReason = `Invalid numeric value "${String(rawVal)}" in "${sourceCol}"`;
          break;
        }
        modelInputRow[modelFeat] = numVal;
      } else {
        modelInputRow[modelFeat] = String(rawVal).trim();
      }
    }

    let actualYield: number | null = null;
    if (matchedTargetCol) {
      actualYield = parseNumericCandidate(rawRow[matchedTargetCol]);
    }

    if (skipReason) {
      rows.push({
        rowNumber: i + 1,
        status: 'skipped',
        skipReason,
        originalData: rawRow,
        predictedYield: null,
        actualYield,
        error: null,
      });
      continue;
    }

    const encoded = encodeRowFeatures(modelInputRow, model.encoder);
    const rawPred = predictEncodedVector(
      encoded,
      model.basePrediction,
      model.trees,
      model.hyperparameters.learningRate
    );
    const predictedYield = Math.max(0, Math.round(rawPred * 1000) / 1000);
    validPreds.push(predictedYield);

    let error: number | null = null;
    if (actualYield !== null) {
      error = Math.round((actualYield - predictedYield) * 1000) / 1000;
      evalActuals.push(actualYield);
      evalPreds.push(predictedYield);
    }

    rows.push({
      rowNumber: i + 1,
      status: 'predicted',
      originalData: rawRow,
      predictedYield,
      actualYield,
      error,
    });
  }

  let avgPredictedYield: number | null = null;
  let minPredictedYield: number | null = null;
  let maxPredictedYield: number | null = null;
  let stdDevPredictedYield: number | null = null;

  if (validPreds.length > 0) {
    const sum = validPreds.reduce((a, b) => a + b, 0);
    const mean = sum / validPreds.length;
    const variance =
      validPreds.reduce((a, b) => a + (b - mean) ** 2, 0) / validPreds.length;
    avgPredictedYield = Math.round(mean * 1000) / 1000;
    minPredictedYield = Math.round(Math.min(...validPreds) * 1000) / 1000;
    maxPredictedYield = Math.round(Math.max(...validPreds) * 1000) / 1000;
    stdDevPredictedYield = Math.round(Math.sqrt(variance) * 1000) / 1000;
  }

  const evaluationMetrics =
    evalActuals.length >= 2
      ? {
          ...computeRegressionMetrics(evalActuals, evalPreds),
          evaluatedCount: evalActuals.length,
        }
      : null;

  return {
    datasetName: dataset.name,
    runAt: new Date().toISOString(),
    totalRecords: dataset.rows.length,
    successfulPredictions: validPreds.length,
    skippedRecords: dataset.rows.length - validPreds.length,
    hasActualTarget: evalActuals.length > 0,
    targetColumnUsedForEvaluation: matchedTargetCol,
    yieldUnit: model.yieldUnit,
    avgPredictedYield,
    minPredictedYield,
    maxPredictedYield,
    stdDevPredictedYield,
    evaluationMetrics,
    columns: displayColumns,
    rows,
  };
}
