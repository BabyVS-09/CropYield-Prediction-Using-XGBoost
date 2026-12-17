import { parseNumericCandidate } from './datasetParser';
import type {
  AgronomicRole,
  AgriculturalInsight,
  BatchPredictionSummary,
  CleanedDataset,
  TrainedXGBoostModel,
} from '../types/agriculture';

function computePearson(xs: number[], ys: number[]): number | null {
  if (xs.length < 5 || xs.length !== ys.length) return null;
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  return denom > 1e-9 ? num / denom : 0;
}

function findColumnByRole(dataset: CleanedDataset, role: AgronomicRole): string | null {
  const found = dataset.columns.find((c) => c.role === role);
  return found ? found.name : null;
}

export function computeColumnYieldCorrelation(
  dataset: CleanedDataset,
  featureCol: string
): number | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const row of dataset.rows) {
    const x = parseNumericCandidate(row[featureCol]);
    const y = parseNumericCandidate(row[dataset.targetColumn]);
    if (x !== null && y !== null) {
      xs.push(x);
      ys.push(y);
    }
  }
  return computePearson(xs, ys);
}

export function generateAgriculturalInsights(
  dataset: CleanedDataset | null,
  model: TrainedXGBoostModel | null,
  batchSummary: BatchPredictionSummary | null
): AgriculturalInsight[] {
  const insights: AgriculturalInsight[] = [];
  if (!dataset) return insights;

  const targetCol = dataset.targetColumn;
  const unit = dataset.yieldUnit;

  // 1. Data quality & cleaning insight
  const rep = dataset.cleaningReport;
  insights.push({
    id: 'insight_data_quality',
    category: 'Data Quality',
    title: 'Dataset Completeness & Preprocessing Audit',
    observation: `Cleaning retained ${rep.cleanedRowCount} of ${rep.originalRowCount} records (${rep.completenessAfterPct}% completeness), resolving ${rep.missingValuesHandled} missing values, ${rep.duplicatesRemoved} duplicates, and ${rep.outliersDetected} IQR outliers.`,
    recommendation:
      rep.outliersDetected > 0
        ? 'Review capped extreme sensor or rainfall records in the cleaning table to confirm they represent measurement errors rather than rare weather events.'
        : 'Dataset exhibits consistent numerical bounds suitable for gradient-boosted regression modeling.',
    evidenceMetric: `${rep.completenessBeforePct}% -> ${rep.completenessAfterPct}% completeness`,
  });

  // 2. Crop yield ranking insight
  const cropCol = findColumnByRole(dataset, 'crop');
  if (cropCol) {
    const byCrop = new Map<string, number[]>();
    for (const row of dataset.rows) {
      const c = String(row[cropCol] ?? '').trim();
      const y = parseNumericCandidate(row[targetCol]);
      if (!c || y === null) continue;
      const arr = byCrop.get(c) ?? [];
      arr.push(y);
      byCrop.set(c, arr);
    }
    const ranked = Array.from(byCrop.entries())
      .map(([crop, vals]) => ({
        crop,
        count: vals.length,
        mean: vals.reduce((a, b) => a + b, 0) / vals.length,
      }))
      .sort((a, b) => b.mean - a.mean);

    if (ranked.length >= 2) {
      const top = ranked[0];
      const low = ranked[ranked.length - 1];
      insights.push({
        id: 'insight_crop_perf',
        category: 'Crop Performance',
        title: `Highest & Lowest Mean Yield Across ${ranked.length} Crops`,
        observation: `"${top.crop}" recorded the highest average yield at ${top.mean.toFixed(2)} ${unit} (n=${top.count}), whereas "${low.crop}" averaged ${low.mean.toFixed(2)} ${unit} (n=${low.count}).`,
        recommendation:
          'Compare crop-specific yield baselines independently rather than pooling raw biomass crops (e.g., Sugarcane/Tuber crops) with grain crops without crop stratification.',
        evidenceMetric: `Top mean: ${top.mean.toFixed(2)} ${unit}`,
      });
    }
  }

  // 3. Rainfall correlation & bracket insight
  const rainCol = findColumnByRole(dataset, 'rainfall');
  if (rainCol) {
    const r = computeColumnYieldCorrelation(dataset, rainCol);
    const rainMeta = dataset.columns.find((c) => c.name === rainCol);
    if (r !== null && rainMeta && rainMeta.mean !== undefined) {
      const direction =
        r >= 0.15 ? 'positively correlated' : r <= -0.15 ? 'negatively correlated' : 'non-linearly related';
      insights.push({
        id: 'insight_rainfall',
        category: 'Rainfall',
        title: `Precipitation Relationship (${rainCol})`,
        observation: `Rainfall averages ${rainMeta.mean.toFixed(1)} (range ${rainMeta.min?.toFixed(0)}–${rainMeta.max?.toFixed(0)}) and is ${direction} with ${targetCol} (Pearson r = ${r.toFixed(2)}).`,
        recommendation:
          Math.abs(r) < 0.15
            ? 'Because crop water demand differs across cultivars, inspect rainfall response separately per crop type rather than relying on a single global linear threshold.'
            : r > 0
              ? 'Supplemental irrigation during dry spells below dataset median rainfall may reduce yield downside.'
              : 'Evaluate drainage and waterlogging risk in high-rainfall records above the upper quartile.',
        evidenceMetric: `r = ${r >= 0 ? '+' : ''}${r.toFixed(2)}`,
      });
    }
  }

  // 4. Soil & pH / NPK insight
  const soilCol = findColumnByRole(dataset, 'soil');
  const phCol = findColumnByRole(dataset, 'ph');
  const nCol = findColumnByRole(dataset, 'nitrogen');
  if (soilCol || phCol || nCol) {
    const parts: string[] = [];
    if (soilCol) {
      const bySoil = new Map<string, number[]>();
      for (const row of dataset.rows) {
        const s = String(row[soilCol] ?? '').trim();
        const y = parseNumericCandidate(row[targetCol]);
        if (!s || y === null) continue;
        const arr = bySoil.get(s) ?? [];
        arr.push(y);
        bySoil.set(s, arr);
      }
      const bestSoil = Array.from(bySoil.entries())
        .map(([soil, vals]) => ({
          soil,
          mean: vals.reduce((a, b) => a + b, 0) / vals.length,
        }))
        .sort((a, b) => b.mean - a.mean)[0];
      if (bestSoil) {
        parts.push(`"${bestSoil.soil}" soil leads with mean ${bestSoil.mean.toFixed(2)} ${unit}`);
      }
    }
    if (phCol) {
      const phMeta = dataset.columns.find((c) => c.name === phCol);
      if (phMeta?.mean !== undefined) {
        parts.push(`mean soil pH is ${phMeta.mean.toFixed(2)}`);
      }
    }
    if (nCol) {
      const nCorr = computeColumnYieldCorrelation(dataset, nCol);
      if (nCorr !== null) {
        parts.push(`${nCol} shows r = ${nCorr >= 0 ? '+' : ''}${nCorr.toFixed(2)} with yield`);
      }
    }

    if (parts.length > 0) {
      insights.push({
        id: 'insight_soil_nutrients',
        category: 'Soil & Nutrients',
        title: 'Soil Texture, pH & Nutrient Observations',
        observation: `Observed dataset profile: ${parts.join('; ')}.`,
        recommendation:
          'Maintain soil pH within each crop’s agronomic optimum (typically 6.0–7.2 for most field crops) to maximize nitrogen and phosphorus uptake efficiency.',
        evidenceMetric: phCol ? `${phCol} tracked` : `${soilCol ?? nCol} analyzed`,
      });
    }
  }

  // 5. XGBoost model insight (only when trained!)
  if (model && model.featureImportance.length > 0) {
    const topFeat = model.featureImportance[0];
    const secondFeat = model.featureImportance[1];
    insights.push({
      id: 'insight_model_driver',
      category: 'Yield Driver',
      title: `Primary XGBoost Split Driver: ${topFeat.feature}`,
      observation: `"${topFeat.feature}" accounts for ${topFeat.gainImportancePct.toFixed(1)}% of total split gain across ${model.trees.length} boosted trees${secondFeat ? `, followed by "${secondFeat.feature}" (${secondFeat.gainImportancePct.toFixed(1)}%)` : ''}.`,
      recommendation:
        'Prioritize accurate field measurement and timely validation for the top-ranked input features before running batch yield forecasts.',
      evidenceMetric: `${topFeat.gainImportancePct.toFixed(1)}% gain share`,
    });

    insights.push({
      id: 'insight_model_reliability',
      category: 'Model Reliability',
      title: 'Holdout Test Accuracy & Generalization',
      observation: `On ${model.testRowCount} unseen test records, XGBoost achieved R² = ${model.metrics.r2.toFixed(3)}, RMSE = ${model.metrics.rmse.toFixed(3)} ${model.yieldUnit}, and MAE = ${model.metrics.mae.toFixed(3)} ${model.yieldUnit}.`,
      recommendation:
        model.metrics.r2 >= 0.75
          ? 'Test generalization is strong; continue monitoring out-of-sample batch residuals when applying to new regions or seasons.'
          : 'Moderate R² suggests additional agronomic predictors (e.g., sowing date, cultivar, irrigation events) or more training samples could reduce residual variance.',
      evidenceMetric: `Test R² = ${model.metrics.r2.toFixed(3)}`,
    });
  }

  // 6. Batch prediction summary insight
  if (batchSummary && batchSummary.successfulPredictions > 0) {
    insights.push({
      id: 'insight_batch_summary',
      category: 'Yield Driver',
      title: `Batch Forecast Summary (${batchSummary.datasetName})`,
      observation: `Processed ${batchSummary.totalRecords} rows: ${batchSummary.successfulPredictions} predicted (mean ${batchSummary.avgPredictedYield?.toFixed(2)} ${batchSummary.yieldUnit}, range ${batchSummary.minPredictedYield?.toFixed(2)}–${batchSummary.maxPredictedYield?.toFixed(2)}) and ${batchSummary.skippedRecords} skipped.`,
      recommendation:
        batchSummary.skippedRecords > 0
          ? 'Inspect skipped rows in the Batch Prediction table to resolve missing or non-numeric feature cells.'
          : 'All rows satisfied feature requirements and are ready for CSV/Excel export.',
      evidenceMetric: `${batchSummary.successfulPredictions}/${batchSummary.totalRecords} predicted`,
    });
  }

  return insights;
}
