import { inferAgronomicRole, isMissingValue, parseNumericCandidate } from './datasetParser';
import type {
  ActualVsPredictedPoint,
  CleanedDataset,
  DataRow,
  FeatureEncoder,
  FeatureImportanceItem,
  ModelMetrics,
  RegressionTreeNode,
  SinglePredictionResult,
  TrainedXGBoostModel,
  XGBoostHyperparameters,
} from '../types/agriculture';

export const DEFAULT_XGBOOST_PARAMS: XGBoostHyperparameters = {
  nEstimators: 65,
  maxDepth: 4,
  learningRate: 0.12,
  lambda: 1.5,
  gamma: 0.01,
  minChildWeight: 2,
  subsample: 0.85,
  colsampleByTree: 0.9,
  testSplitRatio: 0.2,
  randomSeed: 42,
};

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffleIndices(n: number, seed: number): number[] {
  const rand = createRng(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

function fitFeatureEncoder(
  trainRows: DataRow[],
  featureColumns: string[],
  targetColumn: string,
  columnTypes: Map<string, 'numeric' | 'categorical' | 'empty'>
): FeatureEncoder {
  const numericFeatures: string[] = [];
  const categoricalFeatures: string[] = [];
  const numericMedians: Record<string, number> = {};
  const categoryMaps: Record<string, Record<string, number>> = {};
  const categoryLists: Record<string, string[]> = {};
  const defaultCategoryValue: Record<string, number> = {};

  const trainTargets = trainRows
    .map((r) => parseNumericCandidate(r[targetColumn]))
    .filter((v): v is number => v !== null);
  const globalMean =
    trainTargets.length > 0
      ? trainTargets.reduce((a, b) => a + b, 0) / trainTargets.length
      : 0;

  for (const col of featureColumns) {
    const dtype = columnTypes.get(col) ?? 'categorical';
    if (dtype === 'numeric') {
      numericFeatures.push(col);
      const vals = trainRows
        .map((r) => parseNumericCandidate(r[col]))
        .filter((v): v is number => v !== null)
        .sort((a, b) => a - b);
      if (vals.length > 0) {
        const mid = Math.floor(vals.length / 2);
        numericMedians[col] =
          vals.length % 2 === 0 ? (vals[mid - 1] + vals[mid]) / 2 : vals[mid];
      } else {
        numericMedians[col] = 0;
      }
    } else if (dtype === 'categorical') {
      categoricalFeatures.push(col);
      const sumByCat = new Map<string, { sum: number; count: number }>();
      for (const row of trainRows) {
        const rawCat = row[col];
        const y = parseNumericCandidate(row[targetColumn]);
        if (isMissingValue(rawCat) || y === null) continue;
        const cat = String(rawCat).trim();
        const entry = sumByCat.get(cat) ?? { sum: 0, count: 0 };
        entry.sum += y;
        entry.count += 1;
        sumByCat.set(cat, entry);
      }

      // Smoothed M-estimate target encoding computed strictly on training fold
      const smoothingM = 5;
      const map: Record<string, number> = {};
      const cats: string[] = [];
      for (const [cat, stats] of sumByCat.entries()) {
        map[cat] = (stats.sum + smoothingM * globalMean) / (stats.count + smoothingM);
        cats.push(cat);
      }
      cats.sort((a, b) => a.localeCompare(b));
      categoryMaps[col] = map;
      categoryLists[col] = cats;
      defaultCategoryValue[col] = globalMean;
    }
  }

  return {
    featureNames: [...featureColumns],
    numericFeatures,
    categoricalFeatures,
    numericMedians,
    categoryMaps,
    categoryLists,
    defaultCategoryValue,
  };
}

export function encodeRowFeatures(row: DataRow, encoder: FeatureEncoder): number[] {
  return encoder.featureNames.map((col) => {
    if (encoder.numericFeatures.includes(col)) {
      const parsed = parseNumericCandidate(row[col]);
      return parsed !== null ? parsed : (encoder.numericMedians[col] ?? 0);
    }
    const raw = row[col];
    if (isMissingValue(raw)) {
      return encoder.defaultCategoryValue[col] ?? 0;
    }
    const key = String(raw).trim();
    const map = encoder.categoryMaps[col] ?? {};
    if (key in map) return map[key];
    // Case-insensitive lookup fallback
    const lowerKey = key.toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (k.toLowerCase() === lowerKey) return v;
    }
    return encoder.defaultCategoryValue[col] ?? 0;
  });
}

function buildXGBTree(
  X: number[][],
  gradients: number[],
  hessians: number[],
  sampleIndices: number[],
  featureSubIndices: number[],
  featureNames: string[],
  depth: number,
  params: XGBoostHyperparameters,
  gainTracker: number[],
  splitCountTracker: number[]
): RegressionTreeNode {
  let G = 0;
  let H = 0;
  for (const idx of sampleIndices) {
    G += gradients[idx];
    H += hessians[idx];
  }

  const leafWeight = -G / (H + params.lambda);

  if (
    depth >= params.maxDepth ||
    sampleIndices.length < Math.max(2, params.minChildWeight * 2) ||
    H <= params.minChildWeight
  ) {
    return { isLeaf: true, leafValue: leafWeight };
  }

  const parentScore = (G * G) / (H + params.lambda);
  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const fIdx of featureSubIndices) {
    // Sort sample indices by feature value
    const pairs = sampleIndices
      .map((i) => ({ idx: i, val: X[i][fIdx] }))
      .sort((a, b) => a.val - b.val);

    let GL = 0;
    let HL = 0;

    for (let i = 0; i < pairs.length - 1; i++) {
      const cur = pairs[i];
      const next = pairs[i + 1];
      GL += gradients[cur.idx];
      HL += hessians[cur.idx];

      if (cur.val === next.val) continue;

      const GR = G - GL;
      const HR = H - HL;

      if (HL < params.minChildWeight || HR < params.minChildWeight) continue;

      const gain =
        0.5 *
          ((GL * GL) / (HL + params.lambda) +
            (GR * GR) / (HR + params.lambda) -
            parentScore) -
        params.gamma;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = (cur.val + next.val) / 2;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 0) {
    return { isLeaf: true, leafValue: leafWeight };
  }

  bestLeft = [];
  bestRight = [];
  for (const idx of sampleIndices) {
    if (X[idx][bestFeature] <= bestThreshold) {
      bestLeft.push(idx);
    } else {
      bestRight.push(idx);
    }
  }

  if (bestLeft.length === 0 || bestRight.length === 0) {
    return { isLeaf: true, leafValue: leafWeight };
  }

  gainTracker[bestFeature] += bestGain;
  splitCountTracker[bestFeature] += 1;

  return {
    isLeaf: false,
    featureIndex: bestFeature,
    featureName: featureNames[bestFeature],
    threshold: bestThreshold,
    gain: bestGain,
    left: buildXGBTree(
      X,
      gradients,
      hessians,
      bestLeft,
      featureSubIndices,
      featureNames,
      depth + 1,
      params,
      gainTracker,
      splitCountTracker
    ),
    right: buildXGBTree(
      X,
      gradients,
      hessians,
      bestRight,
      featureSubIndices,
      featureNames,
      depth + 1,
      params,
      gainTracker,
      splitCountTracker
    ),
  };
}

function evaluateTree(node: RegressionTreeNode, x: number[]): number {
  let cur: RegressionTreeNode = node;
  while (!cur.isLeaf) {
    const fIdx = cur.featureIndex ?? 0;
    const thresh = cur.threshold ?? 0;
    if (x[fIdx] <= thresh) {
      if (!cur.left) break;
      cur = cur.left;
    } else {
      if (!cur.right) break;
      cur = cur.right;
    }
  }
  return cur.leafValue ?? 0;
}

export function predictEncodedVector(
  x: number[],
  basePrediction: number,
  trees: RegressionTreeNode[],
  learningRate: number
): number {
  let pred = basePrediction;
  for (const tree of trees) {
    pred += learningRate * evaluateTree(tree, x);
  }
  return pred;
}

export function computeRegressionMetrics(actual: number[], predicted: number[]): {
  mae: number;
  rmse: number;
  r2: number;
  mape: number;
} {
  const n = actual.length;
  if (n === 0) {
    return { mae: 0, rmse: 0, r2: 0, mape: 0 };
  }

  let absSum = 0;
  let sqSum = 0;
  let apeSum = 0;
  let apeCount = 0;
  const meanActual = actual.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0;

  for (let i = 0; i < n; i++) {
    const err = actual[i] - predicted[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    ssTot += (actual[i] - meanActual) ** 2;
    if (Math.abs(actual[i]) > 1e-6) {
      apeSum += Math.abs(err / actual[i]);
      apeCount++;
    }
  }

  const mae = absSum / n;
  const rmse = Math.sqrt(sqSum / n);
  const r2 = ssTot > 1e-9 ? 1 - sqSum / ssTot : 0;
  const mape = apeCount > 0 ? (apeSum / apeCount) * 100 : 0;

  return {
    mae: Math.round(mae * 10000) / 10000,
    rmse: Math.round(rmse * 10000) / 10000,
    r2: Math.round(r2 * 10000) / 10000,
    mape: Math.round(mape * 100) / 100,
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = xs[i] - meanX;
    const vy = ys[i] - meanY;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  return denom > 1e-9 ? num / denom : 0;
}

export function trainXGBoostModel(
  dataset: CleanedDataset,
  targetColumn: string,
  selectedFeatures: string[],
  customParams: Partial<XGBoostHyperparameters> = {}
): { model?: TrainedXGBoostModel; error?: string } {
  // Guard against target leakage
  const cleanFeatures = selectedFeatures.filter((f) => f !== targetColumn);
  if (cleanFeatures.length === 0) {
    return {
      error: 'Select at least one input feature column (excluding the target yield column).',
    };
  }

  const targetMeta = dataset.columns.find((c) => c.name === targetColumn);
  if (!targetMeta || targetMeta.dataType !== 'numeric') {
    return {
      error: `Target column "${targetColumn}" must be numerical for XGBoost regression.`,
    };
  }

  // Filter rows with valid numerical target
  const validRows = dataset.rows.filter((r) => parseNumericCandidate(r[targetColumn]) !== null);
  if (validRows.length < 10) {
    return {
      error: `Only ${validRows.length} valid records with numerical "${targetColumn}" were found. At least 10 records are needed to train and evaluate XGBoost.`,
    };
  }

  const params: XGBoostHyperparameters = {
    ...DEFAULT_XGBOOST_PARAMS,
    ...customParams,
  };

  const shuffled = shuffleIndices(validRows.length, params.randomSeed);
  const testCount = Math.max(2, Math.round(validRows.length * params.testSplitRatio));
  const trainCount = validRows.length - testCount;

  const trainRows = shuffled.slice(0, trainCount).map((i) => validRows[i]);
  const testRows = shuffled.slice(trainCount).map((i) => validRows[i]);

  const colTypeMap = new Map(dataset.columns.map((c) => [c.name, c.dataType]));
  const encoder = fitFeatureEncoder(trainRows, cleanFeatures, targetColumn, colTypeMap);

  const XTrain = trainRows.map((r) => encodeRowFeatures(r, encoder));
  const yTrain = trainRows.map((r) => parseNumericCandidate(r[targetColumn]) ?? 0);

  const XTest = testRows.map((r) => encodeRowFeatures(r, encoder));
  const yTest = testRows.map((r) => parseNumericCandidate(r[targetColumn]) ?? 0);

  const basePrediction = yTrain.reduce((a, b) => a + b, 0) / yTrain.length;
  const currentPreds = new Array(trainCount).fill(basePrediction);
  const trees: RegressionTreeNode[] = [];
  const gainTracker = new Array(cleanFeatures.length).fill(0);
  const splitCountTracker = new Array(cleanFeatures.length).fill(0);

  const rng = createRng(params.randomSeed + 7);
  const featureIndicesAll = cleanFeatures.map((_, i) => i);

  for (let m = 0; m < params.nEstimators; m++) {
    // Squared error loss: L = 0.5*(y - y_hat)^2 => g = y_hat - y, h = 1
    const gradients = new Array(trainCount);
    const hessians = new Array(trainCount).fill(1);
    for (let i = 0; i < trainCount; i++) {
      gradients[i] = currentPreds[i] - yTrain[i];
    }

    // Subsample rows
    const rowSubCount = Math.max(4, Math.floor(trainCount * params.subsample));
    const sampledRows: number[] = [];
    for (let i = 0; i < trainCount; i++) {
      if (rng() <= params.subsample || sampledRows.length < 4) {
        sampledRows.push(i);
      }
    }
    if (sampledRows.length > rowSubCount && rowSubCount >= 4) {
      sampledRows.length = rowSubCount;
    }

    // Colsample features
    const colSubCount = Math.max(1, Math.round(cleanFeatures.length * params.colsampleByTree));
    const shuffledFeatures = [...featureIndicesAll].sort(() => rng() - 0.5);
    const featureSubIndices = shuffledFeatures.slice(0, colSubCount);

    const tree = buildXGBTree(
      XTrain,
      gradients,
      hessians,
      sampledRows,
      featureSubIndices,
      cleanFeatures,
      0,
      params,
      gainTracker,
      splitCountTracker
    );

    trees.push(tree);
    for (let i = 0; i < trainCount; i++) {
      currentPreds[i] += params.learningRate * evaluateTree(tree, XTrain[i]);
    }
  }

  const yTrainPred = XTrain.map((x) =>
    predictEncodedVector(x, basePrediction, trees, params.learningRate)
  );
  const yTestPred = XTest.map((x) =>
    predictEncodedVector(x, basePrediction, trees, params.learningRate)
  );

  const testMetrics = computeRegressionMetrics(yTest, yTestPred);
  const trainMetrics = computeRegressionMetrics(yTrain, yTrainPred);

  const metrics: ModelMetrics = {
    mae: testMetrics.mae,
    rmse: testMetrics.rmse,
    r2: testMetrics.r2,
    mape: testMetrics.mape,
    trainMae: trainMetrics.mae,
    trainRmse: trainMetrics.rmse,
    trainR2: trainMetrics.r2,
  };

  // Normalize feature importance
  const totalGain = gainTracker.reduce((a, b) => a + b, 0);
  const cropCol = dataset.columns.find((c) => c.role === 'crop')?.name;

  const featureImportance: FeatureImportanceItem[] = cleanFeatures
    .map((feat, idx) => {
      const colMeta = dataset.columns.find((c) => c.name === feat);
      const role = colMeta?.role ?? inferAgronomicRole(feat);
      const pct =
        totalGain > 0
          ? Math.round((gainTracker[idx] / totalGain) * 10000) / 100
          : Math.round((100 / cleanFeatures.length) * 100) / 100;

      let directionHint = 'Non-linear split driver';
      if (colMeta?.dataType === 'numeric') {
        const colVals = XTrain.map((row) => row[idx]);
        const corr = pearsonCorrelation(colVals, yTrain);
        if (corr >= 0.15) directionHint = `Positive correlation (r = +${corr.toFixed(2)})`;
        else if (corr <= -0.15) directionHint = `Negative correlation (r = ${corr.toFixed(2)})`;
        else directionHint = `Non-linear / threshold effect (r = ${corr.toFixed(2)})`;
      } else {
        directionHint = 'Categorical group stratification';
      }

      return {
        feature: feat,
        role,
        gainImportancePct: pct,
        splitCount: splitCountTracker[idx],
        directionHint,
      };
    })
    .sort((a, b) => b.gainImportancePct - a.gainImportancePct);

  const testPredictions: ActualVsPredictedPoint[] = yTest.map((actual, i) => {
    const predicted = Math.round(yTestPred[i] * 1000) / 1000;
    const residual = Math.round((actual - predicted) * 1000) / 1000;
    return {
      index: i + 1,
      actual: Math.round(actual * 1000) / 1000,
      predicted,
      residual,
      absError: Math.round(Math.abs(residual) * 1000) / 1000,
      cropLabel: cropCol ? String(testRows[i][cropCol] ?? '') : undefined,
    };
  });

  const allTargets = [...yTrain, ...yTest];
  const targetMean = allTargets.reduce((a, b) => a + b, 0) / allTargets.length;
  const targetStd = Math.sqrt(
    allTargets.reduce((a, b) => a + (b - targetMean) ** 2, 0) / allTargets.length
  );

  return {
    model: {
      id: `xgb_${Date.now()}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      trainedAt: new Date().toISOString(),
      targetColumn,
      yieldUnit: dataset.yieldUnit,
      featureColumns: cleanFeatures,
      hyperparameters: params,
      basePrediction,
      trees,
      encoder,
      trainRowCount: trainCount,
      testRowCount: testCount,
      metrics,
      featureImportance,
      testPredictions,
      targetStats: {
        min: Math.round(Math.min(...allTargets) * 100) / 100,
        max: Math.round(Math.max(...allTargets) * 100) / 100,
        mean: Math.round(targetMean * 100) / 100,
        stdDev: Math.round(targetStd * 100) / 100,
      },
    },
  };
}

export function predictSingleRecord(
  model: TrainedXGBoostModel,
  inputValues: Record<string, string | number>
): SinglePredictionResult {
  const row: DataRow = {};
  for (const feat of model.featureColumns) {
    // Explicit target leakage safeguard
    if (feat === model.targetColumn) continue;
    row[feat] = inputValues[feat] ?? null;
  }

  const encoded = encodeRowFeatures(row, model.encoder);
  const rawPred = predictEncodedVector(
    encoded,
    model.basePrediction,
    model.trees,
    model.hyperparameters.learningRate
  );
  const predictedYield = Math.max(0, Math.round(rawPred * 1000) / 1000);
  const margin = Math.round(model.metrics.rmse * 1000) / 1000;

  return {
    predictedYield,
    yieldUnit: model.yieldUnit,
    confidenceBandLow: Math.max(0, Math.round((predictedYield - margin) * 1000) / 1000),
    confidenceBandHigh: Math.round((predictedYield + margin) * 1000) / 1000,
    inputSnapshot: { ...inputValues },
    timestamp: new Date().toISOString(),
  };
}
