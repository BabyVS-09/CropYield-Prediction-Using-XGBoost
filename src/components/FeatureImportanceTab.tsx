import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { NavigationTab, TrainedXGBoostModel } from '../types/agriculture';

interface FeatureImportanceTabProps {
  trainedModel: TrainedXGBoostModel | null;
  onNavigate: (tab: NavigationTab) => void;
}

export const FeatureImportanceTab: React.FC<FeatureImportanceTabProps> = ({
  trainedModel,
  onNavigate,
}) => {
  if (!trainedModel) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Feature Importance Not Computed
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Train the XGBoost model first to inspect genuine split-gain importance across your
          dataset’s agricultural predictors.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('prediction')}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Go to XGBoost Training
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-xl font-bold text-slate-900">
          XGBoost Split-Gain Feature Importance
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Measured directly from total regularized loss reduction (Gain) across{' '}
          {trainedModel.trees.length} trained trees targeting{' '}
          <span className="font-mono text-xs font-semibold">{trainedModel.targetColumn}</span>.
        </p>

        <div className="mt-6 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={trainedModel.featureImportance}
              layout="vertical"
              margin={{ top: 8, right: 28, left: 40, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
              <XAxis
                type="number"
                unit="%"
                tick={{ fontSize: 11, fill: '#475569' }}
              />
              <YAxis
                type="category"
                dataKey="feature"
                width={150}
                tick={{ fontSize: 12, fill: '#0f172a' }}
              />
              <Tooltip formatter={(val: unknown) => `${Number(val).toFixed(2)}%`} />
              <Bar
                dataKey="gainImportancePct"
                name="Gain Importance (%)"
                fill="#047857"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Feature Ranking & Agronomic Influence
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Rank</th>
                <th className="py-2.5 pr-4 font-semibold">Feature Name</th>
                <th className="py-2.5 pr-4 font-semibold">Agronomic Role</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Gain Share</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Tree Splits</th>
                <th className="py-2.5 font-semibold">Observed Relationship</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trainedModel.featureImportance.map((item, idx) => (
                <tr key={item.feature} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-4 font-mono text-slate-500 tabular-nums">#{idx + 1}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{item.feature}</td>
                  <td className="py-2.5 pr-4 capitalize text-slate-600">
                    {item.role.replace('_', ' ')}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {item.gainImportancePct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-slate-700 tabular-nums">
                    {item.splitCount}
                  </td>
                  <td className="py-2.5 text-slate-600">{item.directionHint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
