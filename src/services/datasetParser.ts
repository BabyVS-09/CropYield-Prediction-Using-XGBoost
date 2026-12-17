import Papa from 'papaparse';
import type {
  AgronomicRole,
  ColumnDataType,
  ColumnMetadata,
  DataRow,
  RawDataset,
} from '../types/agriculture';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'nan', 'none', '-', '--', '?', 'undefined']);

export function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val) || !Number.isFinite(val);
  const s = String(val).trim().toLowerCase();
  return MISSING_TOKENS.has(s);
}

export function parseNumericCandidate(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (isMissingValue(val)) return null;
  const raw = String(val).trim().replace(/,/g, '');
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(raw)) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  // Handle values with attached units like "45.2 mm" or "28.4C"
  const unitMatch = raw.match(/^([+-]?\d+(?:\.\d+)?)\s*(mm|cm|c|°c|f|%|kg\/ha|t\/ha|tons\/ha|ppm|mg\/kg)$/i);
  if (unitMatch) {
    const parsed = Number(unitMatch[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function inferAgronomicRole(header: string): AgronomicRole {
  const norm = header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');

  if (/(hist|prev|past|prior).*yield|yield.*(hist|prev|past)/.test(norm)) {
    return 'historical_yield';
  }
  if (/(yield|production|output_tons|harvest_t|kg_ha|tons_per_hectare|t_ha)/.test(norm)) {
    return 'yield';
  }
  if (/(crop|cultivar|variety|commodity|plant_type|species)/.test(norm)) {
    return 'crop';
  }
  if (/(soil_type|soil_class|soil_category|soil_texture|soil$)/.test(norm)) {
    return 'soil';
  }
  if (/(rain|precip|pluvi)/.test(norm)) {
    return 'rainfall';
  }
  if (/(temp|temperature|heat)/.test(norm)) {
    return 'temperature';
  }
  if (/(humid|moisture_air|rel_hum|rh$)/.test(norm)) {
    return 'humidity';
  }
  if (/(^ph$|soil_ph|ph_level|acidity)/.test(norm)) {
    return 'ph';
  }
  if (/(nitrogen|^n_content$|^n_ppm$|^n$|^soil_n$)/.test(norm)) {
    return 'nitrogen';
  }
  if (/(phosphor|^p_content$|^p_ppm$|^p$|^soil_p$)/.test(norm)) {
    return 'phosphorus';
  }
  if (/(potass|^k_content$|^k_ppm$|^k$|^soil_k$)/.test(norm)) {
    return 'potassium';
  }
  return 'other';
}

export function detectYieldUnit(targetColumn: string | null): string {
  if (!targetColumn) return 't/ha';
  const lower = targetColumn.toLowerCase();
  if (lower.includes('kg_ha') || lower.includes('kg/ha') || lower.includes('kg')) return 'kg/ha';
  if (lower.includes('bu_ac') || lower.includes('bushel')) return 'bu/acre';
  if (lower.includes('q_ha') || lower.includes('quintal')) return 'q/ha';
  return 't/ha';
}

export function analyzeColumns(headers: string[], rows: DataRow[]): ColumnMetadata[] {
  return headers.map((header) => {
    let nonMissing = 0;
    let numericCount = 0;
    const numericVals: number[] = [];
    const uniqueSet = new Set<string>();
    const sampleValues: string[] = [];

    for (const row of rows) {
      const val = row[header];
      if (isMissingValue(val)) continue;
      nonMissing++;
      const str = String(val).trim();
      uniqueSet.add(str);
      if (sampleValues.length < 4 && !sampleValues.includes(str)) {
        sampleValues.push(str);
      }
      const num = parseNumericCandidate(val);
      if (num !== null) {
        numericCount++;
        numericVals.push(num);
      }
    }

    const missingCount = rows.length - nonMissing;
    let dataType: ColumnDataType = 'empty';
    if (nonMissing > 0) {
      dataType = numericCount / nonMissing >= 0.7 ? 'numeric' : 'categorical';
    }

    const role = inferAgronomicRole(header);

    if (dataType === 'numeric' && numericVals.length > 0) {
      const sorted = [...numericVals].sort((a, b) => a - b);
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      const mean = numericVals.reduce((acc, v) => acc + v, 0) / numericVals.length;
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance =
        numericVals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / numericVals.length;
      const stdDev = Math.sqrt(variance);

      return {
        name: header,
        dataType,
        role,
        missingCount,
        uniqueCount: uniqueSet.size,
        sampleValues,
        min,
        max,
        mean,
        median,
        stdDev,
      };
    }

    return {
      name: header,
      dataType,
      role,
      missingCount,
      uniqueCount: uniqueSet.size,
      sampleValues,
    };
  });
}

export function buildRawDatasetFromParsed(params: {
  id: string;
  name: string;
  source: 'uploaded' | 'sample';
  description?: string;
  fileSizeBytes?: number;
  headers: string[];
  rows: DataRow[];
}): RawDataset {
  const columns = analyzeColumns(params.headers, params.rows);

  const yieldCol =
    columns.find((c) => c.role === 'yield' && c.dataType === 'numeric') ??
    [...columns].reverse().find((c) => c.dataType === 'numeric') ??
    null;

  const suggestedTarget = yieldCol ? yieldCol.name : null;

  const suggestedFeatures = columns
    .filter((c) => {
      if (c.name === suggestedTarget) return false;
      if (c.dataType === 'empty') return false;
      const lower = c.name.toLowerCase();
      if (/^(id|row_id|record_id|sample_id|index)$/.test(lower)) return false;
      return true;
    })
    .map((c) => c.name);

  return {
    id: params.id,
    name: params.name,
    source: params.source,
    description: params.description,
    fileSizeBytes: params.fileSizeBytes,
    uploadedAt: new Date().toISOString(),
    headers: params.headers,
    rows: params.rows,
    columns,
    suggestedTarget,
    suggestedFeatures,
    yieldUnit: detectYieldUnit(suggestedTarget),
  };
}

export interface CsvParseOptions {
  minRows?: number;
  requireNumericColumn?: boolean;
}

export function parseCsvText(
  csvText: string,
  meta: {
    id: string;
    name: string;
    source: 'uploaded' | 'sample';
    description?: string;
    fileSizeBytes?: number;
  },
  options: CsvParseOptions = {}
): { dataset?: RawDataset; error?: string } {
  const minRows = options.minRows ?? 5;
  const requireNumericColumn = options.requireNumericColumn ?? true;

  if (!csvText || !csvText.trim()) {
    return { error: 'The uploaded CSV file is empty.' };
  }

  const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors && parsed.errors.length > 0) {
    const fatal = parsed.errors.find(
      (e) => e.type === 'Quotes' || e.type === 'Delimiter'
    );
    if (fatal && (!parsed.data || parsed.data.length === 0)) {
      return {
        error: `CSV parsing failed (${fatal.message}). Please upload a valid comma-separated CSV file.`,
      };
    }
  }

  const rawHeaders = (parsed.meta.fields ?? []).filter((h) => h.length > 0);
  if (rawHeaders.length < 2) {
    return {
      error:
        'Dataset must contain at least 2 columns.',
    };
  }

  if (!parsed.data || parsed.data.length < minRows) {
    return {
      error: `Dataset contains only ${parsed.data?.length ?? 0} rows. At least ${minRows} record(s) are required.`,
    };
  }

  const normalizedRows: DataRow[] = parsed.data.map((row) => {
    const cleanRow: DataRow = {};
    for (const h of rawHeaders) {
      const rawVal = row[h];
      cleanRow[h] = rawVal === undefined ? null : String(rawVal).trim();
    }
    return cleanRow;
  });

  const dataset = buildRawDatasetFromParsed({
    ...meta,
    headers: rawHeaders,
    rows: normalizedRows,
  });

  if (requireNumericColumn) {
    const numericCols = dataset.columns.filter((c) => c.dataType === 'numeric');
    if (numericCols.length === 0) {
      return {
        error:
          'No numerical columns were detected. Crop yield estimation requires at least one numerical yield target column.',
      };
    }
  }

  return { dataset };
}

export async function parseCsvFile(
  file: File,
  options: CsvParseOptions = {}
): Promise<{ dataset?: RawDataset; error?: string }> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.csv') && file.type !== 'text/csv') {
    return {
      error: `Unsupported file "${file.name}". Please upload a valid .csv agricultural dataset.`,
    };
  }
  if (file.size === 0) {
    return { error: `File "${file.name}" is empty (0 bytes).` };
  }
  if (file.size > 25 * 1024 * 1024) {
    return { error: `File "${file.name}" exceeds the 25 MB browser processing limit.` };
  }

  try {
    const text = await file.text();
    return parseCsvText(
      text,
      {
        id: `ds_${Date.now()}`,
        name: file.name.replace(/\.csv$/i, ''),
        source: 'uploaded',
        fileSizeBytes: file.size,
      },
      options
    );
  } catch {
    return { error: `Failed to read "${file.name}". Ensure it is UTF-8 encoded text.` };
  }
}
