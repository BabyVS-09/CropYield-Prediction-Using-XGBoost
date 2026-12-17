import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber, Magnetic, ParallaxImage, RevealText, ScoreRing } from './ui/fx';
import {
  ArrowRight,
  Camera,
  Database,
  FileSpreadsheet,
  FileText,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { BUILTIN_SPECIMEN_IMAGES, HERO_FIELD_IMAGE_URL } from '../data/sampleImages';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  CropHealthResult,
  CropIdentificationResult,
  DiseaseDetectionResult,
  ImageModelConfig,
  ImageModelKind,
  NavigationTab,
  TrainedXGBoostModel,
} from '../types/agriculture';

interface HomeDashboardTabProps {
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  batchSummary: BatchPredictionSummary | null;
  imageModels: Record<ImageModelKind, ImageModelConfig>;
  cropIdResults: CropIdentificationResult[];
  diseaseResults: DiseaseDetectionResult[];
  healthResults: CropHealthResult[];
  onNavigate: (tab: NavigationTab) => void;
}

export const HomeDashboardTab: React.FC<HomeDashboardTabProps> = ({
  cleanedDataset,
  trainedModel,
  batchSummary,
  imageModels,
  cropIdResults,
  diseaseResults,
  healthResults,
  onNavigate,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const readyVisionCount = Object.values(imageModels).filter((m) => m.status === 'ready').length;
  const totalImagesAnalyzed = cropIdResults.length + diseaseResults.length + healthResults.length;

  // Real distribution of the active dataset's target column (12 bins) for the hero visual
  const bins = useMemo(() => {
    if (!cleanedDataset) return [] as number[];
    const vals = cleanedDataset.rows
      .map((r) => Number((r as Record<string, unknown>)[cleanedDataset.targetColumn]))
      .filter((v) => Number.isFinite(v));
    if (vals.length < 2) return [] as number[];
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const out = new Array(12).fill(0) as number[];
    vals.forEach((v) => {
      out[Math.min(11, Math.floor(((v - min) / (max - min || 1)) * 12))] += 1;
    });
    const peak = Math.max(...out) || 1;
    return out.map((n) => n / peak);
  }, [cleanedDataset]);

  const rise = { hidden: { opacity: 0, y: 40 }, show: { opacity: 1, y: 0 } };
  const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, margin: '-80px' }, variants: rise, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const } };

  return (
    <div>
      {/* ───────── HERO ───────── */}
      <section className="cy-grain relative isolate flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#06180f] text-white">
        {!heroImgFailed && (
          <ParallaxImage src={HERO_FIELD_IMAGE_URL} alt="Terraced agricultural cropland at golden hour" />
        )}
        {/* hidden probe keeps the original image-error fallback state meaningful */}
        {!heroImgFailed && <img src={HERO_FIELD_IMAGE_URL} alt="" aria-hidden="true" onError={() => setHeroImgFailed(true)} className="hidden" />}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#06180f] via-[#06180f]/40 to-[#06180f]/70" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#06180f]/90 via-transparent to-transparent" />
        <div aria-hidden className="absolute -left-32 top-1/3 h-[34rem] w-[34rem] rounded-full bg-[#c6f432]/20 blur-[120px]" />
        <div aria-hidden className="absolute -right-20 bottom-0 h-[28rem] w-[28rem] rounded-full bg-emerald-400/25 blur-[120px]" />

        <div className="relative z-10 px-5 pt-14 sm:px-10 lg:px-14">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9, duration: 0.8 }} className="mb-6 inline-flex items-center gap-2 rounded-full cy-glass-dark px-4 py-1.5 text-xs text-emerald-50">
            <span className="h-2 w-2 rounded-full bg-[#c6f432] shadow-[0_0_10px_#c6f432]" /> Precision Agronomy &amp; Computer Vision Workbench
          </motion.p>
          <RevealText delay={1.7} text="THE FUTURE OF AGRICULTURE IS INTELLIGENT." className="cy-display max-w-[20ch] text-[clamp(2.6rem,7vw,6.75rem)]" />
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.7, duration: 0.8 }} className="cy-lime-text font-display mt-6 text-xl font-semibold sm:text-3xl">
            Predict smarter. Grow better. Harvest the future.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.9, duration: 0.8 }} className="mt-8 flex flex-wrap items-center gap-4">
            <Magnetic>
              <button type="button" onClick={() => onNavigate('prediction')} className="inline-flex items-center gap-2 rounded-full bg-[#c6f432] px-7 py-4 text-sm font-bold text-[#06180f] shadow-[0_0_40px_rgba(198,244,50,0.45)] transition-shadow hover:shadow-[0_0_60px_rgba(198,244,50,0.7)] whitespace-nowrap">
                <TrendingUp className="h-4 w-4" />
                <span>Train &amp; Predict Yield</span>
              </button>
            </Magnetic>
            <Magnetic>
              <button type="button" onClick={() => onNavigate('image-hub')} className="cy-glass-dark inline-flex items-center gap-2 rounded-full px-7 py-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap">
                <Camera className="h-4 w-4" />
                <span>Open Crop Vision</span>
              </button>
            </Magnetic>
          </motion.div>
        </div>

        {/* floating live-data glass panels */}
        <div className="relative z-10 grid gap-4 px-5 pb-8 pt-12 sm:px-10 lg:grid-cols-12 lg:px-14">
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.1, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="cy-glass-dark cy-float rounded-[1.75rem] p-5 lg:col-span-5">
            <p className="text-xs text-emerald-100/80">Active cleaned dataset</p>
            <p className="font-display mt-1 text-4xl font-bold tabular-nums">
              {cleanedDataset ? <AnimatedNumber value={cleanedDataset.cleaningReport.cleanedRowCount} /> : '0'}
              <span className="ml-2 text-base font-medium text-emerald-100/70">rows</span>
            </p>
            <div className="mt-4 flex h-20 items-end gap-1.5" role="img" aria-label="Distribution of the target column in the active dataset">
              {bins.length > 0 ? bins.map((h, i) => (
                <motion.span key={i} initial={{ height: 0 }} animate={{ height: `${Math.max(6, h * 100)}%` }} transition={{ delay: 3.4 + i * 0.05, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="flex-1 rounded-t-md bg-gradient-to-t from-emerald-500/60 to-[#c6f432]" />
              )) : <p className="self-center text-xs text-emerald-100/70">Load a dataset to see its yield distribution.</p>}
            </div>
            <p className="mt-3 truncate text-xs text-emerald-100/80">
              {cleanedDataset ? `${cleanedDataset.name} · ${cleanedDataset.cleaningReport.completenessAfterPct}% complete` : 'No dataset loaded yet'}
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.25, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="cy-glass-dark flex items-center gap-5 rounded-[1.75rem] p-5 lg:col-span-4 lg:mt-10" style={{ animation: 'cy-float 8s ease-in-out 1s infinite' }}>
            <ScoreRing value={trainedModel ? Math.max(0, trainedModel.metrics.r2) : 0} label="R² fit %" dark />
            <div className="min-w-0">
              <p className="text-xs text-emerald-100/80">XGBoost model status</p>
              <p className="font-display mt-1 text-2xl font-bold tabular-nums">{trainedModel ? `R² ${trainedModel.metrics.r2.toFixed(3)}` : 'Not Trained'}</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                {trainedModel ? `RMSE ${trainedModel.metrics.rmse} ${trainedModel.yieldUnit} · ${trainedModel.trees.length} trees` : 'Train model on cleaned dataset'}
              </p>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-3">
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.4, duration: 0.9 }} className="cy-glass-dark rounded-[1.5rem] p-4">
              <p className="text-[11px] text-emerald-100/80">Batch predictions</p>
              <p className="font-display mt-1 text-3xl font-bold tabular-nums">{batchSummary ? <AnimatedNumber value={batchSummary.successfulPredictions} /> : '0'}</p>
              <p className="mt-1 text-[11px] leading-snug text-emerald-100/75">
                {batchSummary ? `Avg ${batchSummary.avgPredictedYield ?? 'N/A'} ${batchSummary.yieldUnit} · ${batchSummary.skippedRecords} skipped` : 'Run prediction across entire CSV'}
              </p>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.5, duration: 0.9 }} className="cy-glass-dark rounded-[1.5rem] p-4">
              <p className="text-[11px] text-emerald-100/80">Vision models active</p>
              <p className="font-display mt-1 text-3xl font-bold tabular-nums text-[#c6f432]">{readyVisionCount} / 3</p>
              <p className="mt-1 text-[11px] leading-snug text-emerald-100/75">
                {totalImagesAnalyzed > 0 ? `${totalImagesAnalyzed} image(s) classified` : 'Pre-trained CNN weights loaded & ready'}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-10 px-3 py-10 sm:px-5 lg:px-6">
        {/* ───────── SPECIMEN MOSAIC ───────── */}
        <motion.section {...inView} className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#06180f] sm:text-5xl">Trained Crop &amp; Leaf Specimen Gallery</h2>
              <p className="mt-2 text-sm text-slate-600">
                Photographic training specimens powering the starter TensorFlow.js CNN classifiers. Click any specimen to test live classification.
              </p>
            </div>
            <button type="button" onClick={() => onNavigate('image-hub')} className="rounded-full bg-[#06180f] px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 whitespace-nowrap">
              Open CNN Training Studio
            </button>
          </div>

          <div className="grid grid-flow-dense auto-rows-[9rem] grid-cols-2 gap-3 sm:auto-rows-[10rem] sm:grid-cols-4 lg:grid-cols-6">
            {BUILTIN_SPECIMEN_IMAGES.filter((s, idx) => s.category !== 'disease' || idx < 14).map((spec, i) => {
              const targetTab: NavigationTab =
                spec.category === 'crop' ? 'crop-identification' : spec.category === 'disease' ? 'disease-detection' : 'crop-health';
              const big = i % 6 === 0;
              const tall = false;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => onNavigate(targetTab)}
                  className={`group relative overflow-hidden rounded-[1.5rem] bg-[#06180f] text-left ring-1 ring-black/5 ${big ? 'col-span-2' : ''} ${tall ? 'row-span-2' : ''}`}
                >
                  <img src={spec.url} alt={`${spec.label} — ${spec.subtitle}`} referrerPolicy="no-referrer" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#06180f]/90 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <p className="truncate text-sm font-semibold text-white">{spec.label.replace(/_/g, ' ')}</p>
                    <p className="truncate text-xs text-emerald-100/80">{spec.subtitle}</p>
                  </div>
                  <span aria-hidden className="absolute right-3 top-3 flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-[#c6f432] text-[#06180f] opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100"><ArrowRight className="h-4 w-4" /></span>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* ───────── PIPELINES: one dark, one light ───────── */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          <motion.div {...inView} className="cy-grain relative overflow-hidden rounded-[2rem] bg-[#06180f] p-7 text-white lg:col-span-3">
            <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#c6f432]/20 blur-3xl" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold sm:text-3xl">Tabular XGBoost Yield Pipeline</h2>
                <p className="mt-2 max-w-xl text-sm text-emerald-100/80">
                  Flexible column detection, automated cleaning, SheetJS Excel export, single-record estimation, and zero-leakage batch forecasting.
                </p>
              </div>
              <FileSpreadsheet className="h-6 w-6 shrink-0 text-[#c6f432]" />
            </div>
            <div className="relative mt-6 divide-y divide-white/10 border-t border-white/10 text-sm">
              {([
                ['dataset', '1. Upload CSV & Run Automated Cleaning (CSV / Excel Export)', true],
                ['prediction', '2. Train XGBoost & Run Single-Record Yield Prediction', false],
                ['batch-prediction', '3. Batch Predict Entire Uploaded Dataset (Predicted_Yield)', false],
                ['analysis', '4. Explore Crop, Soil, Rainfall & Nutrient Distributions', false],
              ] as Array<[NavigationTab, string, boolean]>).map(([tab, label, withIcon]) => (
                <button key={tab} type="button" onClick={() => onNavigate(tab)} className="group flex w-full items-center justify-between py-4 text-left text-emerald-50 transition-colors hover:text-[#c6f432]">
                  <span className="flex items-center gap-2">
                    {withIcon && <Database className="h-4 w-4 text-[#c6f432]" />}
                    <span>{label}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-emerald-300/60 transition-transform group-hover:translate-x-1 group-hover:text-[#c6f432]" />
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div {...inView} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#c6f432] to-[#7ff0b0] p-7 text-[#06180f] lg:col-span-2 lg:mt-12">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">Crop Vision &amp; Pathology Pipeline</h2>
                <p className="mt-2 text-sm text-[#06180f]/75">
                  Client-side TensorFlow.js CNN classification with pre-trained starter weights and an interactive browser CNN trainer for custom crop &amp; disease classes.
                </p>
              </div>
              <Sprout className="h-6 w-6 shrink-0" />
            </div>
            <div className="mt-6 divide-y divide-[#06180f]/15 border-t border-[#06180f]/15 text-sm">
              {([
                ['crop-identification', '1. Crop Identification (Pre-trained Rice / Wheat / Maize + Custom)', ArrowRight],
                ['disease-detection', '2. Leaf Disease Detection & Preventive Guidance', ArrowRight],
                ['crop-health', '3. Crop Health Analysis (Healthy / Diseased / Uncertain)', ArrowRight],
                ['reports', '4. Generate Combined PDF, Excel & CSV Reports', FileText],
              ] as Array<[NavigationTab, string, React.ComponentType<{ className?: string }>]>).map(([tab, label, Icon]) => (
                <button key={tab} type="button" onClick={() => onNavigate(tab)} className="group flex w-full items-center justify-between gap-3 py-4 text-left font-medium transition-transform hover:translate-x-1">
                  <span>{label}</span>
                  <Icon className="h-4 w-4 shrink-0" />
                </button>
              ))}
            </div>
          </motion.div>
        </section>
      </div>
    </div>
  );
};
