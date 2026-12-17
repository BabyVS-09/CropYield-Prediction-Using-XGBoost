import { parseCsvText } from '../services/datasetParser';
import type { RawDataset } from '../types/agriculture';

export interface SampleDatasetSpec {
  id: string;
  title: string;
  subtitle: string;
  csv: string;
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function generateIndianCropYieldCsv(): string {
  const rand = createSeededRng(202601);
  const crops = [
    { name: 'Rice', baseYield: 4.4, optRain: 1250, optTemp: 27, optPh: 6.2, optN: 95 },
    { name: 'Ragi', baseYield: 2.8, optRain: 720, optTemp: 26, optPh: 6.1, optN: 55 },
    { name: 'Wheat', baseYield: 4.1, optRain: 580, optTemp: 20, optPh: 6.8, optN: 105 },
    { name: 'Maize', baseYield: 5.2, optRain: 820, optTemp: 25, optPh: 6.4, optN: 110 },
    { name: 'Tomato', baseYield: 26.5, optRain: 650, optTemp: 24, optPh: 6.3, optN: 120 },
    { name: 'Potato', baseYield: 22.8, optRain: 600, optTemp: 19, optPh: 5.8, optN: 115 },
    { name: 'Cotton', baseYield: 2.5, optRain: 780, optTemp: 29, optPh: 7.1, optN: 85 },
    { name: 'Sugarcane', baseYield: 74.0, optRain: 1450, optTemp: 28, optPh: 6.6, optN: 165 },
    { name: 'Groundnut', baseYield: 2.3, optRain: 640, optTemp: 27, optPh: 6.5, optN: 35 },
    { name: 'Chilli', baseYield: 3.4, optRain: 710, optTemp: 26, optPh: 6.4, optN: 80 },
  ];
  const soils = ['Alluvial', 'Black', 'Red', 'Loamy', 'Clay Loam', 'Sandy Loam'];
  const soilBonus: Record<string, number> = {
    Alluvial: 1.08,
    Loamy: 1.06,
    'Clay Loam': 1.03,
    Black: 1.01,
    Red: 0.95,
    'Sandy Loam': 0.92,
  };

  const lines = [
    'Crop,Soil_Type,Rainfall_mm,Temperature_C,Humidity_Pct,Soil_pH,Nitrogen_N,Phosphorus_P,Potassium_K,Historical_Yield_t_ha,Crop_Yield_t_ha',
  ];

  const generatedRows: string[] = [];

  for (let i = 0; i < 116; i++) {
    const crop = crops[i % crops.length];
    const soil = soils[(i + Math.floor(rand() * 3)) % soils.length];
    const rainfall = Math.round(crop.optRain * (0.72 + rand() * 0.56));
    const temp = Math.round((crop.optTemp + (rand() - 0.5) * 8) * 10) / 10;
    const humidity = Math.round(48 + rand() * 38);
    const ph = Math.round((crop.optPh + (rand() - 0.5) * 1.4) * 100) / 100;
    const n = Math.round(crop.optN * (0.7 + rand() * 0.6));
    const p = Math.round(30 + rand() * 55);
    const k = Math.round(28 + rand() * 65);

    const rainFactor = 1 - Math.min(0.32, Math.abs(rainfall - crop.optRain) / (crop.optRain * 1.8));
    const tempFactor = 1 - Math.min(0.25, Math.abs(temp - crop.optTemp) / 24);
    const phFactor = 1 - Math.min(0.22, Math.abs(ph - crop.optPh) / 3.5);
    const nutrientFactor = 0.86 + Math.min(0.28, (n / Math.max(crop.optN, 1)) * 0.16 + (p + k) / 600);
    const histYield =
      Math.round(crop.baseYield * soilBonus[soil] * (0.9 + rand() * 0.2) * 100) / 100;
    const noise = 0.95 + rand() * 0.1;
    const actualYield =
      Math.round(
        crop.baseYield *
          soilBonus[soil] *
          rainFactor *
          tempFactor *
          phFactor *
          nutrientFactor *
          noise *
          100
      ) / 100;

    // Inject realistic dirty cases in a few records to showcase automated cleaning
    if (i === 7) {
      generatedRows.push(`${crop.name}, ${soil.toLowerCase()} ,${rainfall},${temp},${humidity},,${n},${p},${k},${histYield},${actualYield}`);
    } else if (i === 19) {
      generatedRows.push(`${crop.name},${soil},${rainfall} mm,${temp},${humidity},${ph},${n},N/A,${k},${histYield},${actualYield}`);
    } else if (i === 34) {
      generatedRows.push(`${crop.name},${soil},${rainfall},invalid,${humidity},${ph},${n},${p},${k},${histYield},${actualYield}`);
    } else if (i === 52) {
      // Extreme rainfall outlier
      generatedRows.push(`${crop.name},${soil},4850,${temp},${humidity},${ph},${n},${p},${k},${histYield},${actualYield}`);
    } else if (i === 77) {
      generatedRows.push(`,${soil},${rainfall},${temp},${humidity},${ph},${n},${p},${k},${histYield},${actualYield}`);
    } else {
      generatedRows.push(
        `${crop.name},${soil},${rainfall},${temp},${humidity},${ph},${n},${p},${k},${histYield},${actualYield}`
      );
    }
  }

  // Add 3 duplicate rows so duplicate removal count > 0
  generatedRows.push(generatedRows[2]);
  generatedRows.push(generatedRows[11]);
  generatedRows.push(generatedRows[25]);

  return [...lines, ...generatedRows].join('\n');
}

function generateRegionalPrecisionCsv(): string {
  const rand = createSeededRng(994411);
  const crops = ['Wheat', 'Maize', 'Rice', 'Groundnut', 'Cotton', 'Chilli'];
  const base: Record<string, number> = {
    Wheat: 4.5,
    Maize: 5.6,
    Rice: 4.9,
    Groundnut: 2.6,
    Cotton: 2.7,
    Chilli: 3.6,
  };
  const soils = ['Loamy', 'Alluvial', 'Black', 'Clay Loam'];
  const rows = [
    'crop_name,soil_category,annual_precip,avg_temp,rel_humidity,ph_level,n_content,p_content,k_content,yield_tons_per_hectare',
  ];

  for (let i = 0; i < 80; i++) {
    const c = crops[i % crops.length];
    const s = soils[(i * 3) % soils.length];
    const precip = Math.round(520 + rand() * 880);
    const temp = Math.round((19 + rand() * 14) * 10) / 10;
    const hum = Math.round(52 + rand() * 34);
    const ph = Math.round((5.8 + rand() * 1.7) * 100) / 100;
    const n = Math.round(45 + rand() * 95);
    const p = Math.round(25 + rand() * 55);
    const k = Math.round(30 + rand() * 60);
    const yieldVal =
      Math.round(
        base[c] *
          (0.84 + (precip / 1600) * 0.18 + (n / 200) * 0.14 - Math.abs(ph - 6.5) * 0.08 + rand() * 0.14) *
          100
      ) / 100;

    if (i === 14 || i === 42) {
      rows.push(`${c},${s},${precip},${temp},,${ph},${n},${p},${k},${yieldVal}`);
    } else {
      rows.push(`${c},${s},${precip},${temp},${hum},${ph},${n},${p},${k},${yieldVal}`);
    }
  }
  rows.push(rows[5]);
  return rows.join('\n');
}

function generateRainfedTrialCsv(): string {
  const rand = createSeededRng(771234);
  const crops = ['Ragi', 'Groundnut', 'Maize', 'Cotton'];
  const baseKg: Record<string, number> = {
    Ragi: 2650,
    Groundnut: 2250,
    Maize: 4950,
    Cotton: 2350,
  };
  const soils = ['Red', 'Sandy Loam', 'Black'];
  const rows = ['Cultivar,Soil_Class,Seasonal_Rain_mm,Mean_Temp_C,Air_Humidity,pH,Yield_kg_ha'];

  for (let i = 0; i < 64; i++) {
    const c = crops[i % crops.length];
    const s = soils[i % soils.length];
    const rain = Math.round(450 + rand() * 520);
    const temp = Math.round((23 + rand() * 8) * 10) / 10;
    const hum = Math.round(45 + rand() * 30);
    const ph = Math.round((5.9 + rand() * 1.3) * 100) / 100;
    const y = Math.round(
      baseKg[c] * (0.85 + (rain / 1100) * 0.25 - Math.abs(temp - 26) * 0.015 + rand() * 0.12)
    );
    rows.push(`${c},${s},${rain},${temp},${hum},${ph},${y}`);
  }
  return rows.join('\n');
}

export const SAMPLE_DATASET_SPECS: SampleDatasetSpec[] = [
  {
    id: 'sample_indian_agronomy',
    title: 'Multi-Crop Agronomy & Soil NPK Dataset',
    subtitle: '119 records · 10 crops · Soil pH, NPK, Weather & Historical Yield (t/ha)',
    csv: generateIndianCropYieldCsv(),
  },
  {
    id: 'sample_regional_precision',
    title: 'Regional Precision Agronomy (Alternate Schema)',
    subtitle: '81 records · 6 crops · Snake_case headers (annual_precip, ph_level, yield_tons_per_hectare)',
    csv: generateRegionalPrecisionCsv(),
  },
  {
    id: 'sample_rainfed_trial',
    title: 'Semi-Arid Rainfed Trial Dataset (kg/ha)',
    subtitle: '64 records · 4 rainfed crops · Cultivar, Soil_Class & Yield_kg_ha without NPK',
    csv: generateRainfedTrialCsv(),
  },
];

export function loadSampleDatasetById(id: string): RawDataset | null {
  const spec = SAMPLE_DATASET_SPECS.find((s) => s.id === id);
  if (!spec) return null;
  const result = parseCsvText(spec.csv, {
    id: spec.id,
    name: spec.title,
    source: 'sample',
    description: spec.subtitle,
  });
  return result.dataset ?? null;
}

export function getAllSampleDatasets(): RawDataset[] {
  return SAMPLE_DATASET_SPECS.map((s) => loadSampleDatasetById(s.id)).filter(
    (d): d is RawDataset => d !== null
  );
}
