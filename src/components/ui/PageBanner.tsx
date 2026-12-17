import React from 'react';
import { motion } from 'motion/react';
import { ParallaxImage, RevealText } from './fx';
import type {
  BatchPredictionSummary, CleanedDataset, CropHealthResult, CropIdentificationResult,
  DiseaseDetectionResult, ImageModelConfig, ImageModelKind, NavigationTab, TrainedXGBoostModel,
} from '../../types/agriculture';

type Motif = 'grid' | 'orbit' | 'scan' | 'wave';
interface Identity { title: string; line: string; img: string; motif: Motif; hue: string; }

const A = '/assets/specimens';
const IDENTITY: Record<Exclude<NavigationTab, 'home'>, Identity> = {
  dataset: { title: 'Dataset Upload & Cleaning', line: 'Raw field records in. Trusted data out.', img: '/src/assets/images/hero_agronomy_field_1796219299769.jpg', motif: 'grid', hue: '#c6f432' },
  analysis: { title: 'Data Analysis', line: 'See what the soil, rain and seasons are saying.', img: `${A}/crop_wheat/wheat_05_field.jpg`, motif: 'wave', hue: '#7ff0b0' },
  prediction: { title: 'Crop Yield Prediction', line: 'Train the model. Forecast the harvest.', img: `${A}/crop_rice/rice_06_canopy.jpg`, motif: 'orbit', hue: '#c6f432' },
  'batch-prediction': { title: 'Batch Yield Prediction', line: 'Forecast every field in one pass.', img: `${A}/health_Healthy/healthy_01_canopy.jpg`, motif: 'grid', hue: '#5eead4' },
  'image-hub': { title: 'Crop Image Analysis', line: 'Three vision models. One lens on the field.', img: '/src/assets/images/crop_sample_wheat_1796219301011.jpg', motif: 'scan', hue: '#c6f432' },
  'crop-identification': { title: 'Crop Identification', line: 'Show it a leaf. It names the crop.', img: '/src/assets/images/crop_sample_rice_1796219299909.jpg', motif: 'scan', hue: '#a3e635' },
  'disease-detection': { title: 'Disease Detection', line: 'Catch blight and rust before they spread.', img: '/src/assets/images/leaf_diseased_blight_1796219301312.jpg', motif: 'scan', hue: '#fbbf24' },
  'crop-health': { title: 'Crop Health Analysis', line: 'Healthy, diseased or uncertain, in seconds.', img: '/src/assets/images/leaf_healthy_canopy_1796219302876.jpg', motif: 'scan', hue: '#34d399' },
  performance: { title: 'Model Performance', line: 'How close the forecast lands to the field.', img: `${A}/crop_sugarcane/sugarcane_03_healthy.jpg`, motif: 'orbit', hue: '#c6f432' },
  importance: { title: 'Feature Importance', line: 'Which factors move the yield most.', img: `${A}/crop_wheat/wheat_04_healthy2.jpg`, motif: 'wave', hue: '#86efac' },
  comparison: { title: 'Dataset Comparison', line: 'Two seasons, side by side.', img: '/src/assets/images/crop_sample_maize_1796219300987.jpg', motif: 'grid', hue: '#5eead4' },
  insights: { title: 'Agricultural Insights', line: 'Plain-language guidance from your own data.', img: `${A}/crop_potato/potato_02_healthy1.jpg`, motif: 'wave', hue: '#c6f432' },
  reports: { title: 'Reports', line: 'Take the findings to the farm office.', img: `${A}/crop_cotton/cotton_03_healthy.jpg`, motif: 'grid', hue: '#d9f99d' },
  about: { title: 'About Project', line: 'An XGBoost and TensorFlow.js framework, end to end.', img: '/src/assets/images/hero_agronomy_field_1796219299769.jpg', motif: 'orbit', hue: '#c6f432' },
};

const Motif: React.FC<{ kind: Motif; hue: string }> = ({ kind, hue }) => {
  if (kind === 'grid') return <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/4 opacity-40" style={{ backgroundImage: `linear-gradient(${hue}55 1px,transparent 1px),linear-gradient(90deg,${hue}55 1px,transparent 1px)`, backgroundSize: '44px 44px', transform: 'perspective(500px) rotateX(58deg) scale(1.6)', transformOrigin: 'bottom', maskImage: 'linear-gradient(to top,#000,transparent)', WebkitMaskImage: 'linear-gradient(to top,#000,transparent)' }} />;
  if (kind === 'scan') return <div aria-hidden className="absolute inset-0 overflow-hidden"><div className="absolute inset-x-0 h-24" style={{ background: `linear-gradient(to bottom,transparent,${hue}33,transparent)`, borderBottom: `1.5px solid ${hue}`, boxShadow: `0 8px 30px ${hue}66`, animation: 'cy-scan 3.8s ease-in-out infinite alternate' }} /></div>;
  if (kind === 'orbit') return <div aria-hidden className="absolute -right-16 top-1/2 -translate-y-1/2">{[180, 280, 380].map((s, i) => <span key={s} className="absolute rounded-full border" style={{ width: s, height: s, right: -s / 2 + 90, top: -s / 2, borderColor: `${hue}${i === 0 ? '88' : '44'}`, animation: `cy-spin ${14 + i * 6}s linear infinite` }} />)}<span className="absolute h-3 w-3 rounded-full" style={{ background: hue, boxShadow: `0 0 20px 6px ${hue}88`, right: 40, top: -100, animation: 'cy-float 5s ease-in-out infinite' }} /></div>;
  return <svg aria-hidden className="absolute inset-x-0 bottom-0 h-24 w-full opacity-70" viewBox="0 0 800 100" preserveAspectRatio="none"><motion.path d="M0 60 C 100 10, 200 110, 300 60 S 500 10, 600 60 S 750 90, 800 50" fill="none" stroke={hue} strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: 'easeInOut' }} /></svg>;
};

interface Props {
  tab: Exclude<NavigationTab, 'home'>;
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  batchSummary: BatchPredictionSummary | null;
  imageModels: Record<ImageModelKind, ImageModelConfig>;
  cropIdResults: CropIdentificationResult[];
  diseaseResults: DiseaseDetectionResult[];
  healthResults: CropHealthResult[];
}

export const PageBanner: React.FC<Props> = ({ tab, cleanedDataset: d, trainedModel: m, batchSummary: b, imageModels, cropIdResults, diseaseResults, healthResults }) => {
  const id = IDENTITY[tab];
  const ready = Object.values(imageModels).filter((x) => x.status === 'ready').length;
  const dataChip = d ? `${d.name} · ${d.cleaningReport.cleanedRowCount.toLocaleString()} rows` : 'No dataset loaded';
  const modelChip = m ? `XGBoost R² ${m.metrics.r2.toFixed(3)}` : 'XGBoost not trained';
  const chips: string[] =
    ['dataset', 'analysis', 'comparison', 'insights'].includes(tab) ? [dataChip, ...(d ? [`${d.cleaningReport.completenessAfterPct}% complete`] : [])]
    : ['prediction', 'performance', 'importance'].includes(tab) ? [modelChip, ...(m ? [`${m.trees.length} trees`] : [])]
    : tab === 'batch-prediction' ? [modelChip, b ? `${b.successfulPredictions.toLocaleString()} predicted` : 'No batch run yet']
    : tab === 'reports' ? [dataChip, modelChip, `${cropIdResults.length + diseaseResults.length + healthResults.length} image results`]
    : tab === 'about' ? ['XGBoost', 'TensorFlow.js', 'React']
    : [`${ready} / 3 vision models ready`, `${cropIdResults.length + diseaseResults.length + healthResults.length} images analysed`];

  return (
    <motion.section key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="cy-grain relative mb-6 min-h-[200px] overflow-hidden rounded-[2rem] bg-[#06180f] text-white sm:min-h-[240px]">
      <ParallaxImage src={id.img} range={60} />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#06180f] via-[#06180f]/80 to-[#06180f]/20" />
      <div aria-hidden className="absolute -left-20 -top-20 h-72 w-72 rounded-full blur-3xl" style={{ background: `${id.hue}33` }} />
      <Motif kind={id.motif} hue={id.hue} />
      <div className="relative z-10 flex min-h-[200px] flex-col justify-end gap-4 p-6 sm:min-h-[240px] sm:p-9">
        <RevealText as="h1" text={id.title} className="cy-display max-w-3xl text-4xl sm:text-6xl lg:text-7xl" />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="max-w-md text-base text-emerald-50/90 sm:text-lg">{id.line}</p>
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => <span key={c} className="cy-glass-dark rounded-full px-3 py-1 font-mono text-[11px] tabular-nums text-emerald-50">{c}</span>)}
          </div>
        </div>
      </div>
    </motion.section>
  );
};
