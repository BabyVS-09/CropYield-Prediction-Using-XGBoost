import React, { useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import { generateAgriculturalInsights } from '../services/agriculturalInsights';
import type {
  BatchPredictionSummary,
  CleanedDataset,
  NavigationTab,
  TrainedXGBoostModel,
} from '../types/agriculture';

interface AgriculturalInsightsTabProps {
  cleanedDataset: CleanedDataset | null;
  trainedModel: TrainedXGBoostModel | null;
  batchSummary: BatchPredictionSummary | null;
  onNavigate: (tab: NavigationTab) => void;
}

export const AgriculturalInsightsTab: React.FC<AgriculturalInsightsTabProps> = ({
  cleanedDataset,
  trainedModel,
  batchSummary,
  onNavigate,
}) => {
  const insights = useMemo(
    () => generateAgriculturalInsights(cleanedDataset, trainedModel, batchSummary),
    [cleanedDataset, trainedModel, batchSummary]
  );

  if (!cleanedDataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          No Dataset Loaded for Insights
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Load and clean an agricultural dataset to generate data-grounded agronomic observations.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('dataset')}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Go to Dataset Upload & Cleaning
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Data-Driven Agricultural Insights
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Every observation below is computed directly from "{cleanedDataset.name}"
              {trainedModel ? ' and the trained XGBoost regression model' : ''}. No unsupported
              agronomic claims are generated.
            </p>
          </div>
          <Lightbulb className="h-5 w-5 shrink-0 text-emerald-700" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {insights.map((ins) => (
          <article
            key={ins.id}
            className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-700">{ins.category}</span>
                <span className="font-mono text-slate-500 tabular-nums">{ins.evidenceMetric}</span>
              </div>
              <h3 className="mt-2 font-display text-base font-semibold text-slate-900">
                {ins.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{ins.observation}</p>
            </div>
            <div className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
              <strong className="text-slate-900">Agronomic Recommendation:</strong>{' '}
              {ins.recommendation}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
