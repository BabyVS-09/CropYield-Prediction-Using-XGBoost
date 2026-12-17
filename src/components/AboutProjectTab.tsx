import React from 'react';
import { Download } from 'lucide-react';

export const AboutProjectTab: React.FC = () => {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold text-emerald-700">Project Architecture &amp; Methodology</p>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            An XGBoost-Based Predictive Framework for Crop Yield Estimation
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            CropYield AI combines a regularized gradient-boosted tabular prediction engine (XGBoost
            Regression) with a separate TensorFlow.js computer-vision pipeline for 10-crop
            identification, 11-class leaf disease detection, and crop health analysis.
          </p>
        </div>
        <a
          href="/api/project-zip"
          download="CropYield_AI_Full_Project.zip"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>Download Full Project (.zip)</span>
        </a>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            01. Tabular XGBoost Yield Pipeline
          </h3>
          <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
            <li>
              <strong>Multi-Schema CSV Ingestion:</strong> Automatically detects data types,
              agronomic roles (crop, soil, rainfall, temperature, humidity, pH, N, P, K, historical
              yield, target yield), and units across varied agricultural datasets.
            </li>
            <li>
              <strong>Automated Data Cleaning:</strong> Resolves missing values, removes duplicate
              rows, fixes malformed numeric cells, caps or flags IQR outliers, and exports cleaned
              data as CSV or formatted Excel (.xlsx) via SheetJS.
            </li>
            <li>
              <strong>Zero-Leakage XGBoost Regression:</strong> Fits M-estimate category encoders and
              imputation medians strictly on the training split, builds regularized second-order
              gradient boosted trees, evaluates MAE/RMSE/R² on holdout test samples, and supports
              both single-record and full-dataset batch yield estimation.
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            02. TensorFlow.js Crop Vision Pipeline
          </h3>
          <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
            <li>
              <strong>Model Integrity:</strong> Image classification runs strictly on trained
              TensorFlow.js / Keras MobileNetV2 or CNN models loaded locally or from{' '}
              <code>/models/</code>. No random predictions or LLM substitutes are ever used.
            </li>
            <li>
              <strong>Exporting Keras Models for Browser Inference:</strong>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-emerald-100">
{`pip install tensorflowjs
tensorflowjs_converter \\
  --input_format=keras \\
  crop_mobilenetv2.h5 \\
  public/models/crop-identification/`}
              </pre>
            </li>
            <li>
              <strong>Confidence Safety Thresholds:</strong> Predictions below the configured
              confidence threshold automatically report <em>Unknown / Low Confidence</em> or{' '}
              <em>Uncertain</em> rather than overstating unreliable outputs.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
