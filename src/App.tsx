import React, { useEffect, useState } from 'react';
import { Download, Menu } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { LoadingScreen } from './components/ui/fx';
import { PageBanner } from './components/ui/PageBanner';
import { AboutProjectTab } from './components/AboutProjectTab';
import { AgriculturalInsightsTab } from './components/AgriculturalInsightsTab';
import { AnalysisTab } from './components/AnalysisTab';
import { BatchPredictionTab } from './components/BatchPredictionTab';
import { CropHealthTab } from './components/CropHealthTab';
import { CropIdentificationTab } from './components/CropIdentificationTab';
import { DatasetCleaningTab } from './components/DatasetCleaningTab';
import { DatasetComparisonTab } from './components/DatasetComparisonTab';
import { DiseaseDetectionTab } from './components/DiseaseDetectionTab';
import { FeatureImportanceTab } from './components/FeatureImportanceTab';
import { HomeDashboardTab } from './components/HomeDashboardTab';
import { ImageHubTab } from './components/ImageHubTab';
import { ModelPerformanceTab } from './components/ModelPerformanceTab';
import { ReportsTab } from './components/ReportsTab';
import { Sidebar } from './components/Sidebar';
import { YieldPredictionTab } from './components/YieldPredictionTab';
import { getAllSampleDatasets, loadSampleDatasetById } from './data/sampleDatasets';
import { cleanDataset, DEFAULT_CLEANING_OPTIONS } from './services/dataCleaner';
import {
  checkServerPredeployedModels,
  configureModelFromUrl,
  DEFAULT_IMAGE_MODEL_CONFIGS,
} from './services/tfModelManager';
import { trainXGBoostModel } from './services/xgboostEngine';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  CleaningOptions,
  CropHealthResult,
  CropIdentificationResult,
  DiseaseDetectionResult,
  ImageModelConfig,
  ImageModelKind,
  NavigationTab,
  RawDataset,
  SinglePredictionResult,
  TrainedXGBoostModel,
  XGBoostHyperparameters,
} from './types/agriculture';

const TAB_TITLES: Record<NavigationTab, string> = {
  home: 'Home Dashboard',
  dataset: 'Dataset Upload & Cleaning',
  analysis: 'Data Analysis',
  prediction: 'Crop Yield Prediction',
  'batch-prediction': 'Batch Yield Prediction',
  'image-hub': 'Crop Image Analysis',
  'crop-identification': 'Crop Identification',
  'disease-detection': 'Disease Detection',
  'crop-health': 'Crop Health Analysis',
  performance: 'Model Performance',
  importance: 'Feature Importance',
  comparison: 'Dataset Comparison',
  insights: 'Agricultural Insights',
  reports: 'Reports',
  about: 'About Project',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  // Presentation only: return to the top when switching pages
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  // Presentation only: feeds the cursor spotlight on cards
  const handleSpotlight = (e: React.PointerEvent<HTMLDivElement>) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.rounded-xl.bg-white');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  // Sample & uploaded datasets library
  const [datasetLibrary, setDatasetLibrary] = useState<RawDataset[]>(() => getAllSampleDatasets());
  const [rawDataset, setRawDataset] = useState<RawDataset | null>(() => {
    const initial = loadSampleDatasetById('sample_indian_agronomy');
    return initial;
  });

  const [selectedTarget, setSelectedTarget] = useState<string>(
    () => rawDataset?.suggestedTarget ?? ''
  );
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    () => rawDataset?.suggestedFeatures ?? []
  );
  const [cleaningOptions, setCleaningOptions] = useState<CleaningOptions>(DEFAULT_CLEANING_OPTIONS);

  const [cleanedDataset, setCleanedDataset] = useState<CleanedDataset | null>(() => {
    if (!rawDataset || !rawDataset.suggestedTarget) return null;
    return cleanDataset(
      rawDataset,
      rawDataset.suggestedTarget,
      rawDataset.suggestedFeatures,
      DEFAULT_CLEANING_OPTIONS
    );
  });

  const [trainedModel, setTrainedModel] = useState<TrainedXGBoostModel | null>(null);
  const [singlePrediction, setSinglePrediction] = useState<SinglePredictionResult | null>(null);
  const [batchSummary, setBatchSummary] = useState<BatchPredictionSummary | null>(null);

  // TensorFlow.js image models & results
  const [imageModels, setImageModels] = useState<Record<ImageModelKind, ImageModelConfig>>({
    ...DEFAULT_IMAGE_MODEL_CONFIGS,
  });
  const [cropIdResults, setCropIdResults] = useState<CropIdentificationResult[]>([]);
  const [diseaseResults, setDiseaseResults] = useState<DiseaseDetectionResult[]>([]);
  const [healthResults, setHealthResults] = useState<CropHealthResult[]>([]);

  // Check on startup if pre-trained TFJS models exist under public/models/
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const serverSlots = await checkServerPredeployedModels();
      if (cancelled || serverSlots.length === 0) return;

      for (const slot of serverSlots) {
        try {
          const cfg = await configureModelFromUrl(slot.kind, slot.modelUrl, slot.labels, {
            architecture: 'Custom CNN',
            normalization: '0_1',
            confidenceThreshold: 55,
            sourceType: 'server_hosted',
          });
          if (!cancelled) {
            setImageModels((prev) => ({ ...prev, [slot.kind]: cfg }));
          }
        } catch {
          // Leave slot unconfigured if model fails validation
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoadRawDataset = (raw: RawDataset) => {
    setRawDataset(raw);
    setDatasetLibrary((prev) => {
      const exists = prev.some((d) => d.id === raw.id);
      return exists ? prev.map((d) => (d.id === raw.id ? raw : d)) : [raw, ...prev];
    });
    const nextTarget = raw.suggestedTarget ?? '';
    const nextFeatures = raw.suggestedFeatures;
    setSelectedTarget(nextTarget);
    setSelectedFeatures(nextFeatures);
    if (nextTarget) {
      setCleanedDataset(cleanDataset(raw, nextTarget, nextFeatures, cleaningOptions));
    } else {
      setCleanedDataset(null);
    }
    // Reset stale predictions/model when active dataset changes
    setTrainedModel(null);
    setSinglePrediction(null);
    setBatchSummary(null);
  };

  const handleLoadSampleDataset = (sampleId: string) => {
    const sample = loadSampleDatasetById(sampleId);
    if (sample) handleLoadRawDataset(sample);
  };

  const handleChangeTarget = (col: string) => {
    setSelectedTarget(col);
    setSelectedFeatures((prev) => prev.filter((f) => f !== col));
    setTrainedModel(null);
    setSinglePrediction(null);
    setBatchSummary(null);
  };

  const handleToggleFeature = (col: string) => {
    if (col === selectedTarget) return;
    setSelectedFeatures((prev) =>
      prev.includes(col) ? prev.filter((f) => f !== col) : [...prev, col]
    );
  };

  const handleRunCleaning = () => {
    if (!rawDataset || !selectedTarget) return;
    const cleaned = cleanDataset(rawDataset, selectedTarget, selectedFeatures, cleaningOptions);
    setCleanedDataset(cleaned);
    setTrainedModel(null);
    setSinglePrediction(null);
    setBatchSummary(null);
  };

  const handleTrainModel = (params: XGBoostHyperparameters): string | null => {
    if (!cleanedDataset) return 'Clean the dataset before training XGBoost.';
    const { model, error } = trainXGBoostModel(
      cleanedDataset,
      selectedTarget,
      selectedFeatures,
      params
    );
    if (error || !model) {
      return error ?? 'Model training failed.';
    }
    setTrainedModel(model);
    setSinglePrediction(null);
    return null;
  };

  const handleUpdateImageModel = (kind: ImageModelKind, next: ImageModelConfig) => {
    setImageModels((prev) => ({ ...prev, [kind]: next }));
  };

  return (
    <div className="cy-app flex min-h-screen text-slate-900" onPointerMove={handleSpotlight}>
      <AnimatePresence>{booting && <LoadingScreen onDone={() => setBooting(false)} />}</AnimatePresence>
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between gap-4 rounded-2xl border border-white/60 bg-white/70 px-4 py-2.5 shadow-[0_12px_40px_-20px_rgba(6,24,15,0.45)] backdrop-blur-xl sm:mx-5 lg:mx-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-slate-200 bg-white/80 p-2 text-slate-700 hover:bg-white lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-[#06180f] whitespace-nowrap">
                CropYield AI
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-emerald-800">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 tabular-nums">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
              <span className="truncate max-w-[200px] rounded-full bg-[#06180f]/5 px-3 py-1">
                {cleanedDataset ? cleanedDataset.name : 'No Dataset'}
              </span>
              <span
                className={`rounded-full px-3 py-1 font-mono ${
                  trainedModel ? 'bg-[#c6f432] font-semibold text-[#06180f]' : 'bg-[#06180f]/5 text-slate-500'
                }`}
              >
                {trainedModel
                  ? `XGBoost R² ${trainedModel.metrics.r2.toFixed(3)}`
                  : 'XGBoost Not Trained'}
              </span>
            </div>
            <a
              href="/api/project-zip"
              download="CropYield_AI_Full_Project.zip"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#06180f] px-4 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#c6f432]" />
              <span>Download Full ZIP</span>
            </a>
          </div>
        </header>

        <main
          className={`cy-main flex-1 w-full mx-auto ${
            activeTab === 'home' ? '' : 'max-w-[1440px] px-3 py-6 sm:px-5 lg:px-6'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
          {activeTab !== 'home' && (
            <PageBanner
              tab={activeTab}
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              batchSummary={batchSummary}
              imageModels={imageModels}
              cropIdResults={cropIdResults}
              diseaseResults={diseaseResults}
              healthResults={healthResults}
            />
          )}
          {activeTab === 'home' && (
            <HomeDashboardTab
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              batchSummary={batchSummary}
              imageModels={imageModels}
              cropIdResults={cropIdResults}
              diseaseResults={diseaseResults}
              healthResults={healthResults}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'dataset' && (
            <DatasetCleaningTab
              rawDataset={rawDataset}
              cleanedDataset={cleanedDataset}
              selectedTarget={selectedTarget}
              selectedFeatures={selectedFeatures}
              cleaningOptions={cleaningOptions}
              onLoadRawDataset={handleLoadRawDataset}
              onLoadSampleDataset={handleLoadSampleDataset}
              onChangeTarget={handleChangeTarget}
              onToggleFeature={handleToggleFeature}
              onChangeCleaningOptions={setCleaningOptions}
              onRunCleaning={handleRunCleaning}
            />
          )}

          {activeTab === 'analysis' && (
            <AnalysisTab dataset={cleanedDataset} onNavigate={setActiveTab} />
          )}

          {activeTab === 'prediction' && (
            <YieldPredictionTab
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              singlePrediction={singlePrediction}
              selectedTarget={selectedTarget}
              selectedFeatures={selectedFeatures}
              onChangeTarget={handleChangeTarget}
              onToggleFeature={handleToggleFeature}
              onTrainModel={handleTrainModel}
              onSaveSinglePrediction={setSinglePrediction}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'batch-prediction' && (
            <BatchPredictionTab
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              batchSummary={batchSummary}
              onSaveBatchSummary={setBatchSummary}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'image-hub' && (
            <ImageHubTab
              imageModels={imageModels}
              cropIdResults={cropIdResults}
              diseaseResults={diseaseResults}
              healthResults={healthResults}
              onUpdateModelConfig={handleUpdateImageModel}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'crop-identification' && (
            <CropIdentificationTab
              modelConfig={imageModels.crop_identification}
              results={cropIdResults}
              onUpdateModelConfig={(next) => handleUpdateImageModel('crop_identification', next)}
              onSaveResults={setCropIdResults}
            />
          )}

          {activeTab === 'disease-detection' && (
            <DiseaseDetectionTab
              modelConfig={imageModels.disease_detection}
              results={diseaseResults}
              onUpdateModelConfig={(next) => handleUpdateImageModel('disease_detection', next)}
              onSaveResults={setDiseaseResults}
            />
          )}

          {activeTab === 'crop-health' && (
            <CropHealthTab
              modelConfig={imageModels.crop_health}
              results={healthResults}
              onUpdateModelConfig={(next) => handleUpdateImageModel('crop_health', next)}
              onSaveResults={setHealthResults}
            />
          )}

          {activeTab === 'performance' && (
            <ModelPerformanceTab trainedModel={trainedModel} onNavigate={setActiveTab} />
          )}

          {activeTab === 'importance' && (
            <FeatureImportanceTab trainedModel={trainedModel} onNavigate={setActiveTab} />
          )}

          {activeTab === 'comparison' && (
            <DatasetComparisonTab
              availableDatasets={datasetLibrary}
              activeCleanedDataset={cleanedDataset}
            />
          )}

          {activeTab === 'insights' && (
            <AgriculturalInsightsTab
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              batchSummary={batchSummary}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsTab
              cleanedDataset={cleanedDataset}
              trainedModel={trainedModel}
              singlePrediction={singlePrediction}
              batchSummary={batchSummary}
              cropIdResults={cropIdResults}
              diseaseResults={diseaseResults}
              healthResults={healthResults}
            />
          )}

          {activeTab === 'about' && <AboutProjectTab />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
