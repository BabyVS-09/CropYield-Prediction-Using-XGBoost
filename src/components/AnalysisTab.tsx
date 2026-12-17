import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeColumnYieldCorrelation } from '../services/agriculturalInsights';
import { parseNumericCandidate } from '../services/datasetParser';
import type { AgronomicRole, CleanedDataset, NavigationTab } from '../types/agriculture';

interface AnalysisTabProps {
  dataset: CleanedDataset | null;
  onNavigate: (tab: NavigationTab) => void;
}

function findRoleCol(dataset: CleanedDataset, role: AgronomicRole): string | null {
  return dataset.columns.find((c) => c.role === role)?.name ?? null;
}

export const AnalysisTab: React.FC<AnalysisTabProps> = ({ dataset, onNavigate }) => {
  const analytics = useMemo(() => {
    if (!dataset) return null;
    const targetCol = dataset.targetColumn;
    const cropCol = findRoleCol(dataset, 'crop');
    const soilCol = findRoleCol(dataset, 'soil');
    const rainCol = findRoleCol(dataset, 'rainfall');
    const tempCol = findRoleCol(dataset, 'temperature');
    const humCol = findRoleCol(dataset, 'humidity');

    // Crop stats
    const cropMap = new Map<string, { count: number; yieldSum: number }>();
    if (cropCol) {
      for (const r of dataset.rows) {
        const c = String(r[cropCol] ?? '').trim();
        const y = parseNumericCandidate(r[targetCol]);
        if (!c || y === null) continue;
        const cur = cropMap.get(c) ?? { count: 0, yieldSum: 0 };
        cur.count += 1;
        cur.yieldSum += y;
        cropMap.set(c, cur);
      }
    }
    const cropStats = Array.from(cropMap.entries())
      .map(([crop, s]) => ({
        crop,
        count: s.count,
        avgYield: Math.round((s.yieldSum / s.count) * 100) / 100,
      }))
      .sort((a, b) => b.count - a.count);

    // Soil stats
    const soilMap = new Map<string, { count: number; yieldSum: number }>();
    if (soilCol) {
      for (const r of dataset.rows) {
        const s = String(r[soilCol] ?? '').trim();
        const y = parseNumericCandidate(r[targetCol]);
        if (!s || y === null) continue;
        const cur = soilMap.get(s) ?? { count: 0, yieldSum: 0 };
        cur.count += 1;
        cur.yieldSum += y;
        soilMap.set(s, cur);
      }
    }
    const soilStats = Array.from(soilMap.entries())
      .map(([soil, s]) => ({
        soil,
        count: s.count,
        avgYield: Math.round((s.yieldSum / s.count) * 100) / 100,
      }))
      .sort((a, b) => b.count - a.count);

    // Yield histogram (8 bins)
    const yields = dataset.rows
      .map((r) => parseNumericCandidate(r[targetCol]))
      .filter((v): v is number => v !== null);
    const minY = yields.length ? Math.min(...yields) : 0;
    const maxY = yields.length ? Math.max(...yields) : 1;
    const binCount = 8;
    const binWidth = Math.max((maxY - minY) / binCount, 0.01);
    const yieldHistogram = Array.from({ length: binCount }, (_, idx) => {
      const low = minY + idx * binWidth;
      const high = low + binWidth;
      const count = yields.filter((y) =>
        idx === binCount - 1 ? y >= low && y <= high + 1e-6 : y >= low && y < high
      ).length;
      return {
        range: `${low.toFixed(1)}–${high.toFixed(1)}`,
        count,
      };
    });

    // Rainfall vs Yield scatter
    const rainScatter: Array<{ rainfall: number; yieldVal: number }> = [];
    if (rainCol) {
      for (const r of dataset.rows) {
        const rain = parseNumericCandidate(r[rainCol]);
        const y = parseNumericCandidate(r[targetCol]);
        if (rain !== null && y !== null) {
          rainScatter.push({ rainfall: rain, yieldVal: y });
        }
      }
    }

    // Correlations with target
    const correlations = dataset.columns
      .filter((c) => c.dataType === 'numeric' && c.name !== targetCol)
      .map((c) => {
        const corr = computeColumnYieldCorrelation(dataset, c.name) ?? 0;
        return {
          feature: c.name,
          correlation: Math.round(corr * 1000) / 1000,
        };
      })
      .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));

    // Nutrient & climate summary metrics
    const numericSummary = dataset.columns.filter((c) => c.dataType === 'numeric');

    return {
      cropCol,
      soilCol,
      rainCol,
      tempCol,
      humCol,
      cropStats,
      soilStats,
      yieldHistogram,
      rainScatter,
      correlations,
      numericSummary,
    };
  }, [dataset]);

  if (!dataset || !analytics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          No Cleaned Dataset Available
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Upload or select a sample dataset and run automated cleaning to unlock interactive
          agronomic charts.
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
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Cleaned Records Analyzed</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {dataset.rows.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">{dataset.name}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Distinct Crops / Soils</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {analytics.cropStats.length || '—'} / {analytics.soilStats.length || '—'}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {analytics.cropCol ?? 'No crop col'} · {analytics.soilCol ?? 'No soil col'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Mean {dataset.targetColumn} ({dataset.yieldUnit})
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {dataset.columns
              .find((c) => c.name === dataset.targetColumn)
              ?.mean?.toFixed(2) ?? '—'}
          </p>
          <p className="mt-1 text-xs text-slate-600">Target variable average</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Numeric Predictors</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {analytics.numericSummary.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">Validated numeric columns</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {analytics.cropStats.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Crop Distribution & Average Yield ({dataset.yieldUnit})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Record count and mean {dataset.targetColumn} across detected crop types
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.cropStats} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                  <XAxis
                    dataKey="crop"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="avgYield" name={`Avg Yield (${dataset.yieldUnit})`} fill="#047857" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {analytics.soilStats.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Soil Type Distribution & Record Counts
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Sample representation by {analytics.soilCol}
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.soilStats} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                  <XAxis dataKey="soil" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Records" fill="#0f766e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Yield Distribution Histogram ({dataset.yieldUnit})
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Frequency across {dataset.targetColumn} intervals
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.yieldHistogram} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" name="Samples" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {analytics.rainScatter.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Rainfall vs {dataset.targetColumn} Scatter
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Observed relationship between {analytics.rainCol} and crop yield
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                  <XAxis
                    type="number"
                    dataKey="rainfall"
                    name={analytics.rainCol ?? 'Rainfall'}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <YAxis
                    type="number"
                    dataKey="yieldVal"
                    name={dataset.targetColumn}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter data={analytics.rainScatter} fill="#047857" fillOpacity={0.75} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Feature Correlation with {dataset.targetColumn}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Pearson correlation (r) across numerical agricultural variables
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.correlations}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 40, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                <XAxis type="number" domain={[-1, 1]} tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={120}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="correlation" name="Pearson r" radius={[0, 4, 4, 0]}>
                  {analytics.correlations.map((entry) => (
                    <Cell
                      key={entry.feature}
                      fill={entry.correlation >= 0 ? '#047857' : '#d97706'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Weather, Soil Nutrients & Yield Summary Statistics
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Exact descriptive statistics computed on cleaned records
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Feature</th>
                  <th className="py-2 pr-3 text-right font-semibold">Min</th>
                  <th className="py-2 pr-3 text-right font-semibold">Mean</th>
                  <th className="py-2 pr-3 text-right font-semibold">Median</th>
                  <th className="py-2 pr-3 text-right font-semibold">Max</th>
                  <th className="py-2 text-right font-semibold">Std Dev</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {analytics.numericSummary.map((col) => (
                  <tr key={col.name}>
                    <td className="py-2 pr-3 font-sans font-medium text-slate-900">{col.name}</td>
                    <td className="py-2 pr-3 text-right text-slate-700">{col.min?.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right text-slate-900 font-semibold">
                      {col.mean?.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-700">
                      {col.median?.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-700">{col.max?.toFixed(2)}</td>
                    <td className="py-2 text-right text-slate-600">{col.stdDev?.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
