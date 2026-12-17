import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { NavigationTab, TrainedXGBoostModel } from '../types/agriculture';

interface ModelPerformanceTabProps {
  trainedModel: TrainedXGBoostModel | null;
  onNavigate: (tab: NavigationTab) => void;
}

export const ModelPerformanceTab: React.FC<ModelPerformanceTabProps> = ({
  trainedModel,
  onNavigate,
}) => {
  if (!trainedModel) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Model Evaluation Unavailable
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Train the XGBoost regression model first to inspect genuine holdout test metrics (MAE,
          RMSE, R²) and residual diagnostics.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('prediction')}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Train XGBoost Model
        </button>
      </div>
    );
  }

  const minVal = Math.min(
    ...trainedModel.testPredictions.flatMap((p) => [p.actual, p.predicted])
  );
  const maxVal = Math.max(
    ...trainedModel.testPredictions.flatMap((p) => [p.actual, p.predicted])
  );

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Holdout Test R²</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {trainedModel.metrics.r2.toFixed(4)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Train R²: {trainedModel.metrics.trainR2.toFixed(4)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Holdout Test RMSE</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {trainedModel.metrics.rmse.toFixed(3)} {trainedModel.yieldUnit}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Train RMSE: {trainedModel.metrics.trainRmse.toFixed(3)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Holdout Test MAE</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {trainedModel.metrics.mae.toFixed(3)} {trainedModel.yieldUnit}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            MAPE: {trainedModel.metrics.mape.toFixed(2)}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Dataset Partition</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {trainedModel.trainRowCount} / {trainedModel.testRowCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Train / Test ({Math.round(trainedModel.hyperparameters.testSplitRatio * 100)}% test)
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Actual vs Predicted Yield (Test Split)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Comparison of ground-truth test samples against XGBoost predictions ({trainedModel.yieldUnit})
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual Yield"
                  domain={[Math.floor(minVal), Math.ceil(maxVal)]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted Yield"
                  domain={[Math.floor(minVal), Math.ceil(maxVal)]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <ReferenceLine
                  segment={[
                    { x: minVal, y: minVal },
                    { x: maxVal, y: maxVal },
                  ]}
                  stroke="#047857"
                  strokeDasharray="4 4"
                />
                <Scatter data={trainedModel.testPredictions} fill="#059669" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Test Set Prediction Residuals (Actual − Predicted)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Sample-by-sample error distribution around zero baseline
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trainedModel.testPredictions}
                margin={{ top: 10, right: 16, left: 0, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                <XAxis dataKey="index" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <ReferenceLine y={0} stroke="#334155" />
                <Bar dataKey="residual" name="Residual Error" fill="#0d9488" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Holdout Test Fold Records
        </h3>
        <div className="mt-4 overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-semibold">Test #</th>
                <th className="py-2 pr-4 font-semibold">Crop Label</th>
                <th className="py-2 pr-4 text-right font-semibold">
                  Actual ({trainedModel.yieldUnit})
                </th>
                <th className="py-2 pr-4 text-right font-semibold">
                  Predicted ({trainedModel.yieldUnit})
                </th>
                <th className="py-2 pr-4 text-right font-semibold">Residual</th>
                <th className="py-2 text-right font-semibold">Absolute Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {trainedModel.testPredictions.map((pt) => (
                <tr key={pt.index}>
                  <td className="py-2 pr-4 text-slate-500">{pt.index}</td>
                  <td className="py-2 pr-4 font-sans text-slate-800">{pt.cropLabel || '—'}</td>
                  <td className="py-2 pr-4 text-right text-slate-900">{pt.actual.toFixed(3)}</td>
                  <td className="py-2 pr-4 text-right font-semibold text-emerald-700">
                    {pt.predicted.toFixed(3)}
                  </td>
                  <td className="py-2 pr-4 text-right text-slate-700">
                    {pt.residual >= 0 ? `+${pt.residual.toFixed(3)}` : pt.residual.toFixed(3)}
                  </td>
                  <td className="py-2 text-right text-slate-700">{pt.absError.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
