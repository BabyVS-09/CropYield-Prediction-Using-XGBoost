import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cleanDataset, DEFAULT_CLEANING_OPTIONS } from '../services/dataCleaner';
import { parseNumericCandidate } from '../services/datasetParser';
import type { CleanedDataset, RawDataset } from '../types/agriculture';

interface DatasetComparisonTabProps {
  availableDatasets: RawDataset[];
  activeCleanedDataset: CleanedDataset | null;
}

function summarizeRawForComparison(raw: RawDataset, activeCleaned: CleanedDataset | null) {
  const cleaned =
    activeCleaned && activeCleaned.id === raw.id
      ? activeCleaned
      : cleanDataset(
          raw,
          raw.suggestedTarget ?? raw.headers[raw.headers.length - 1],
          raw.suggestedFeatures,
          DEFAULT_CLEANING_OPTIONS
        );

  const cropCol = cleaned.columns.find((c) => c.role === 'crop')?.name;
  const soilCol = cleaned.columns.find((c) => c.role === 'soil')?.name;
  const rainCol = cleaned.columns.find((c) => c.role === 'rainfall')?.name;
  const yieldMeta = cleaned.columns.find((c) => c.name === cleaned.targetColumn);
  const rainMeta = rainCol ? cleaned.columns.find((c) => c.name === rainCol) : undefined;

  const cropCounts = new Map<string, number>();
  if (cropCol) {
    for (const r of cleaned.rows) {
      const c = String(r[cropCol] ?? '').trim();
      if (c) cropCounts.set(c, (cropCounts.get(c) ?? 0) + 1);
    }
  }

  const soilSet = new Set<string>();
  if (soilCol) {
    for (const r of cleaned.rows) {
      const s = String(r[soilCol] ?? '').trim();
      if (s) soilSet.add(s);
    }
  }

  const yields = cleaned.rows
    .map((r) => parseNumericCandidate(r[cleaned.targetColumn]))
    .filter((v): v is number => v !== null);

  return {
    cleaned,
    cropCounts,
    soilList: Array.from(soilSet),
    rainMean: rainMeta?.mean ?? null,
    rainRange:
      rainMeta?.min !== undefined && rainMeta?.max !== undefined
        ? `${rainMeta.min.toFixed(0)}–${rainMeta.max.toFixed(0)}`
        : 'N/A',
    yieldMean: yieldMeta?.mean ?? null,
    yieldMin: yields.length ? Math.min(...yields) : null,
    yieldMax: yields.length ? Math.max(...yields) : null,
  };
}

export const DatasetComparisonTab: React.FC<DatasetComparisonTabProps> = ({
  availableDatasets,
  activeCleanedDataset,
}) => {
  const [leftId, setLeftId] = useState<string>(availableDatasets[0]?.id ?? '');
  const [rightId, setRightId] = useState<string>(
    availableDatasets[1]?.id ?? availableDatasets[0]?.id ?? ''
  );

  const comparison = useMemo(() => {
    const leftRaw = availableDatasets.find((d) => d.id === leftId) ?? availableDatasets[0];
    const rightRaw = availableDatasets.find((d) => d.id === rightId) ?? availableDatasets[1] ?? leftRaw;
    if (!leftRaw || !rightRaw) return null;

    const left = summarizeRawForComparison(leftRaw, activeCleanedDataset);
    const right = summarizeRawForComparison(rightRaw, activeCleanedDataset);

    const leftCols = new Set(leftRaw.headers);
    const rightCols = new Set(rightRaw.headers);
    const sharedCols = leftRaw.headers.filter((h) => rightCols.has(h));
    const onlyLeftCols = leftRaw.headers.filter((h) => !rightCols.has(h));
    const onlyRightCols = rightRaw.headers.filter((h) => !leftCols.has(h));

    const allCrops = Array.from(
      new Set([...left.cropCounts.keys(), ...right.cropCounts.keys()])
    ).sort();
    const cropChartData = allCrops.map((crop) => ({
      crop,
      DatasetA: left.cropCounts.get(crop) ?? 0,
      DatasetB: right.cropCounts.get(crop) ?? 0,
    }));

    return {
      leftRaw,
      rightRaw,
      left,
      right,
      sharedCols,
      onlyLeftCols,
      onlyRightCols,
      cropChartData,
    };
  }, [availableDatasets, leftId, rightId, activeCleanedDataset]);

  if (!comparison) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Load at least one dataset to compare schemas, quality, and yield statistics.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Agricultural Dataset Comparison
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compare uploaded and built-in agricultural datasets across record counts, column
            schemas, crop/soil coverage, rainfall, yield ranges, and data quality.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Dataset A
            <select
              value={comparison.leftRaw.id}
              onChange={(e) => setLeftId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {availableDatasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.rows.length} rows)
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Dataset B
            <select
              value={comparison.rightRaw.id}
              onChange={(e) => setRightId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {availableDatasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.rows.length} rows)
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Dimension</th>
                <th className="py-2.5 pr-4 font-semibold text-emerald-800">
                  A: {comparison.leftRaw.name}
                </th>
                <th className="py-2.5 font-semibold text-teal-800">
                  B: {comparison.rightRaw.name}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Original / Cleaned Records
                </td>
                <td className="py-2.5 pr-4">
                  {comparison.left.cleaned.cleaningReport.originalRowCount} /{' '}
                  {comparison.left.cleaned.cleaningReport.cleanedRowCount}
                </td>
                <td className="py-2.5">
                  {comparison.right.cleaned.cleaningReport.originalRowCount} /{' '}
                  {comparison.right.cleaned.cleaningReport.cleanedRowCount}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">Column Count</td>
                <td className="py-2.5 pr-4">{comparison.leftRaw.headers.length}</td>
                <td className="py-2.5">{comparison.rightRaw.headers.length}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Completeness (Before -&gt; After)
                </td>
                <td className="py-2.5 pr-4">
                  {comparison.left.cleaned.cleaningReport.completenessBeforePct}% -&gt;{' '}
                  {comparison.left.cleaned.cleaningReport.completenessAfterPct}%
                </td>
                <td className="py-2.5">
                  {comparison.right.cleaned.cleaningReport.completenessBeforePct}% -&gt;{' '}
                  {comparison.right.cleaned.cleaningReport.completenessAfterPct}%
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Missing / Duplicates / Outliers
                </td>
                <td className="py-2.5 pr-4">
                  {comparison.left.cleaned.cleaningReport.missingValuesHandled} /{' '}
                  {comparison.left.cleaned.cleaningReport.duplicatesRemoved} /{' '}
                  {comparison.left.cleaned.cleaningReport.outliersDetected}
                </td>
                <td className="py-2.5">
                  {comparison.right.cleaned.cleaningReport.missingValuesHandled} /{' '}
                  {comparison.right.cleaned.cleaningReport.duplicatesRemoved} /{' '}
                  {comparison.right.cleaned.cleaningReport.outliersDetected}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">Soil Types</td>
                <td className="py-2.5 pr-4 font-sans">
                  {comparison.left.soilList.join(', ') || 'None'}
                </td>
                <td className="py-2.5 font-sans">
                  {comparison.right.soilList.join(', ') || 'None'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Mean Rainfall (Range)
                </td>
                <td className="py-2.5 pr-4">
                  {comparison.left.rainMean !== null
                    ? `${comparison.left.rainMean.toFixed(1)} (${comparison.left.rainRange})`
                    : 'N/A'}
                </td>
                <td className="py-2.5">
                  {comparison.right.rainMean !== null
                    ? `${comparison.right.rainMean.toFixed(1)} (${comparison.right.rainRange})`
                    : 'N/A'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">
                  Target Yield Mean (Min–Max)
                </td>
                <td className="py-2.5 pr-4">
                  {comparison.left.yieldMean !== null
                    ? `${comparison.left.yieldMean.toFixed(2)} (${comparison.left.yieldMin?.toFixed(2)}–${comparison.left.yieldMax?.toFixed(2)} ${comparison.left.cleaned.yieldUnit})`
                    : 'N/A'}
                </td>
                <td className="py-2.5">
                  {comparison.right.yieldMean !== null
                    ? `${comparison.right.yieldMean.toFixed(2)} (${comparison.right.yieldMin?.toFixed(2)}–${comparison.right.yieldMax?.toFixed(2)} ${comparison.right.cleaned.yieldUnit})`
                    : 'N/A'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Schema &amp; Feature Differences
          </h3>
          <div className="space-y-3 text-xs">
            <div>
              <p className="font-semibold text-slate-700">
                Exact Shared Columns ({comparison.sharedCols.length})
              </p>
              <p className="mt-1 font-mono text-slate-600">
                {comparison.sharedCols.join(', ') || 'None (alternate column naming conventions)'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-emerald-800">
                Only in Dataset A ({comparison.onlyLeftCols.length})
              </p>
              <p className="mt-1 font-mono text-slate-600">
                {comparison.onlyLeftCols.join(', ') || 'None'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-teal-800">
                Only in Dataset B ({comparison.onlyRightCols.length})
              </p>
              <p className="mt-1 font-mono text-slate-600">
                {comparison.onlyRightCols.join(', ') || 'None'}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Crop Distribution Comparison
          </h3>
          {comparison.cropChartData.length > 0 ? (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparison.cropChartData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,24,15,0.09)" />
                  <XAxis
                    dataKey="crop"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="DatasetA" name="Dataset A" fill="#047857" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="DatasetB" name="Dataset B" fill="#0f766e" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">
              Neither selected dataset contains a categorical crop column.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
