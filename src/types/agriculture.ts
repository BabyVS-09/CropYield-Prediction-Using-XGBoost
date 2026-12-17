export type NavigationTab =
  | 'home'
  | 'dataset'
  | 'analysis'
  | 'prediction'
  | 'batch-prediction'
  | 'image-hub'
  | 'crop-identification'
  | 'disease-detection'
  | 'crop-health'
  | 'performance'
  | 'importance'
  | 'comparison'
  | 'insights'
  | 'reports'
  | 'about';

export type AgronomicRole =
  | 'crop'
  | 'soil'
  | 'rainfall'
  | 'temperature'
  | 'humidity'
  | 'ph'
  | 'nitrogen'
  | 'phosphorus'
  | 'potassium'
  | 'historical_yield'
  | 'yield'
  | 'other';

export type ColumnDataType = 'numeric' | 'categorical' | 'empty';

export interface ColumnMetadata {
  name: string;
  dataType: ColumnDataType;
  role: AgronomicRole;
  missingCount: number;
  uniqueCount: number;
  sampleValues: string[];
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  stdDev?: number;
}

export type DataRow = Record<string, string | number | null>;

export interface RawDataset {
  id: string;
  name: string;
  source: 'uploaded' | 'sample';
  description?: string;
  fileSizeBytes?: number;
  uploadedAt: string;
  headers: string[];
  rows: DataRow[];
  columns: ColumnMetadata[];
  suggestedTarget: string | null;
  suggestedFeatures: string[];
  yieldUnit: string;
}

export interface CleaningOptions {
  missingNumericStrategy: 'median' | 'mean' | 'drop';
  missingCategoricalStrategy: 'mode' | 'drop';
  removeDuplicates: boolean;
  outlierStrategy: 'cap' | 'remove' | 'flag_only';
  normalizeNumericPreview: boolean;
  dropRowsWithMissingTarget: boolean;
}

export interface ColumnCleaningStat {
  column: string;
  originalType: ColumnDataType;
  missingImputed: number;
  invalidFixed: number;
  outliersDetected: number;
  outliersAdjusted: number;
}

export interface OutlierDetail {
  rowIndex: number;
  column: string;
  originalValue: number;
  adjustedValue: number;
  bounds: [number, number];
}

export interface CleaningReport {
  originalRowCount: number;
  cleanedRowCount: number;
  missingValuesHandled: number;
  duplicatesRemoved: number;
  invalidRecordsHandled: number;
  outliersDetected: number;
  outliersAdjusted: number;
  cleaningStatus: 'Cleaned' | 'Not Cleaned';
  completenessBeforePct: number;
  completenessAfterPct: number;
  columnStats: ColumnCleaningStat[];
  outlierSamples: OutlierDetail[];
  beforePreview: DataRow[];
  afterPreview: DataRow[];
  timestamp: string;
}

export interface CleanedDataset {
  id: string;
  name: string;
  source: 'uploaded' | 'sample';
  headers: string[];
  rows: DataRow[];
  normalizedRows?: DataRow[];
  columns: ColumnMetadata[];
  targetColumn: string;
  featureColumns: string[];
  yieldUnit: string;
  cleaningReport: CleaningReport;
}

export interface XGBoostHyperparameters {
  nEstimators: number;
  maxDepth: number;
  learningRate: number;
  lambda: number;
  gamma: number;
  minChildWeight: number;
  subsample: number;
  colsampleByTree: number;
  testSplitRatio: number;
  randomSeed: number;
}

export interface RegressionTreeNode {
  isLeaf: boolean;
  leafValue?: number;
  featureIndex?: number;
  featureName?: string;
  threshold?: number;
  gain?: number;
  left?: RegressionTreeNode;
  right?: RegressionTreeNode;
}

export interface FeatureEncoder {
  featureNames: string[];
  numericFeatures: string[];
  categoricalFeatures: string[];
  numericMedians: Record<string, number>;
  categoryMaps: Record<string, Record<string, number>>;
  categoryLists: Record<string, string[]>;
  defaultCategoryValue: Record<string, number>;
}

export interface FeatureImportanceItem {
  feature: string;
  role: AgronomicRole;
  gainImportancePct: number;
  splitCount: number;
  directionHint: string;
}

export interface ActualVsPredictedPoint {
  index: number;
  actual: number;
  predicted: number;
  residual: number;
  absError: number;
  cropLabel?: string;
}

export interface ModelMetrics {
  mae: number;
  rmse: number;
  r2: number;
  mape: number;
  trainMae: number;
  trainRmse: number;
  trainR2: number;
}

export interface TrainedXGBoostModel {
  id: string;
  datasetId: string;
  datasetName: string;
  trainedAt: string;
  targetColumn: string;
  yieldUnit: string;
  featureColumns: string[];
  hyperparameters: XGBoostHyperparameters;
  basePrediction: number;
  trees: RegressionTreeNode[];
  encoder: FeatureEncoder;
  trainRowCount: number;
  testRowCount: number;
  metrics: ModelMetrics;
  featureImportance: FeatureImportanceItem[];
  testPredictions: ActualVsPredictedPoint[];
  targetStats: {
    min: number;
    max: number;
    mean: number;
    stdDev: number;
  };
}

export interface SinglePredictionResult {
  predictedYield: number;
  yieldUnit: string;
  confidenceBandLow: number;
  confidenceBandHigh: number;
  inputSnapshot: Record<string, string | number>;
  timestamp: string;
}

export interface BatchPredictionRow {
  rowNumber: number;
  status: 'predicted' | 'skipped';
  skipReason?: string;
  originalData: DataRow;
  predictedYield: number | null;
  actualYield: number | null;
  error: number | null;
}

export interface BatchPredictionSummary {
  datasetName: string;
  runAt: string;
  totalRecords: number;
  successfulPredictions: number;
  skippedRecords: number;
  hasActualTarget: boolean;
  targetColumnUsedForEvaluation: string | null;
  yieldUnit: string;
  avgPredictedYield: number | null;
  minPredictedYield: number | null;
  maxPredictedYield: number | null;
  stdDevPredictedYield: number | null;
  evaluationMetrics: {
    mae: number;
    rmse: number;
    r2: number;
    evaluatedCount: number;
  } | null;
  columns: string[];
  rows: BatchPredictionRow[];
}

export type ImageModelKind = 'crop_identification' | 'disease_detection' | 'crop_health';

export type NormalizationMode = '0_1' | '-1_1' | 'imagenet';

export interface ImageModelConfig {
  kind: ImageModelKind;
  architecture: 'MobileNetV2' | 'Custom CNN';
  status: 'unconfigured' | 'loading' | 'ready' | 'error';
  sourceType: 'none' | 'local_files' | 'url' | 'server_hosted';
  modelName: string;
  modelUrl?: string;
  inputWidth: number;
  inputHeight: number;
  normalization: NormalizationMode;
  confidenceThreshold: number;
  labels: string[];
  errorMessage?: string;
  outputShapeCount?: number;
  loadedAt?: string;
}

export interface UploadedImageItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  file: File;
}

export interface PreprocessedImageInfo {
  originalWidth: number;
  originalHeight: number;
  targetWidth: number;
  targetHeight: number;
  tensorShape: [number, number, number, number];
  normalization: NormalizationMode;
  meanChannels: [number, number, number];
}

export interface ClassProbability {
  label: string;
  confidencePct: number;
}

export interface CropIdentificationResult {
  imageId: string;
  fileName: string;
  previewUrl: string;
  predictedCrop: string;
  confidencePct: number;
  isLowConfidence: boolean;
  topPredictions: ClassProbability[];
  preprocessing: PreprocessedImageInfo;
  inferenceTimeMs: number;
  modelArchitecture: string;
  analyzedAt: string;
}

export interface DiseaseKnowledgeEntry {
  diseaseName: string;
  pathogenType: string;
  description: string;
  symptoms: string;
  preventiveMeasures: string[];
  managementSuggestions: string[];
}

export interface DiseaseDetectionResult {
  imageId: string;
  fileName: string;
  previewUrl: string;
  predictedClass: string;
  isHealthy: boolean;
  isUnknownOrLowConfidence: boolean;
  confidencePct: number;
  topPredictions: ClassProbability[];
  diseaseInfo: DiseaseKnowledgeEntry | null;
  preprocessing: PreprocessedImageInfo;
  inferenceTimeMs: number;
  analyzedAt: string;
}

export type HealthCategory = 'Healthy' | 'Diseased' | 'Uncertain';

export interface CropHealthResult {
  imageId: string;
  fileName: string;
  previewUrl: string;
  healthStatus: HealthCategory;
  rawPredictedLabel: string;
  confidencePct: number;
  topPredictions: ClassProbability[];
  preprocessing: PreprocessedImageInfo;
  inferenceTimeMs: number;
  analyzedAt: string;
}

export interface AgriculturalInsight {
  id: string;
  category: 'Yield Driver' | 'Rainfall' | 'Soil & Nutrients' | 'Crop Performance' | 'Data Quality' | 'Model Reliability';
  title: string;
  observation: string;
  recommendation: string;
  evidenceMetric: string;
}
