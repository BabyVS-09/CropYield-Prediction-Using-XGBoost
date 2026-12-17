import React from 'react';
import { ArrowRight, Bug, Camera, HeartPulse, Sprout } from 'lucide-react';
import type {
  CropHealthResult,
  CropIdentificationResult,
  DiseaseDetectionResult,
  ImageModelConfig,
  ImageModelKind,
  NavigationTab,
} from '../types/agriculture';
import { VisionTrainerStudio } from './VisionTrainerStudio';

interface ImageHubTabProps {
  imageModels: Record<ImageModelKind, ImageModelConfig>;
  cropIdResults: CropIdentificationResult[];
  diseaseResults: DiseaseDetectionResult[];
  healthResults: CropHealthResult[];
  onUpdateModelConfig: (kind: ImageModelKind, next: ImageModelConfig) => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const ImageHubTab: React.FC<ImageHubTabProps> = ({
  imageModels,
  cropIdResults,
  diseaseResults,
  healthResults,
  onUpdateModelConfig,
  onNavigate,
}) => {
  const cards: Array<{
    tab: NavigationTab;
    kind: ImageModelKind;
    title: string;
    description: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      tab: 'crop-identification',
      kind: 'crop_identification',
      title: 'Crop Identification',
      description:
        'CNN classifier pre-trained across all 10 target crops (Rice, Ragi, Wheat, Maize, Tomato, Potato, Cotton, Sugarcane, Groundnut, Chilli).',
      count: cropIdResults.length,
      icon: Sprout,
    },
    {
      tab: 'disease-detection',
      kind: 'disease_detection',
      title: 'Crop Disease Detection',
      description:
        'Leaf pathology CNN trained on 11 classes including Blast, Blight, Rust, Tikka Leaf Spot, Cercospora, Powdery Mildew, and Healthy leaves.',
      count: diseaseResults.length,
      icon: Bug,
    },
    {
      tab: 'crop-health',
      kind: 'crop_health',
      title: 'Crop Health Analysis',
      description:
        'Classifies agricultural plant images strictly into Healthy, Diseased, or Uncertain based on trained CNN confidence.',
      count: healthResults.length,
      icon: HeartPulse,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Crop Image Analysis &amp; Vision Training Studio
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Pre-trained TensorFlow.js Conv2D CNN weights are served automatically from{' '}
              <code>public/models/</code> and run in-browser, completely separate from tabular
              XGBoost regression. You can test specimens immediately, upload your own Keras
              MobileNetV2 models, or train a custom CNN on new crop &amp; disease images below.
            </p>
          </div>
          <Camera className="h-6 w-6 shrink-0 text-emerald-700" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {cards.map((card) => {
          const model = imageModels[card.kind];
          const Icon = card.icon;
          const isReady = model.status === 'ready';
          return (
            <div
              key={card.tab}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-emerald-700" />
                  <span
                    className={`text-xs font-semibold ${
                      isReady ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {isReady ? 'Model Ready' : 'Unconfigured'}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{card.description}</p>
                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <p>
                    Architecture:{' '}
                    <span className="font-mono text-slate-800">{model.architecture}</span>
                  </p>
                  <p>
                    Active Classes:{' '}
                    <span className="font-mono text-slate-800">
                      {model.labels.length > 0 ? model.labels.join(', ') : 'None'}
                    </span>
                  </p>
                  <p>
                    Images Analyzed:{' '}
                    <span className="font-mono text-slate-800 tabular-nums">{card.count}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(card.tab)}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                <span>Open {card.title}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </section>

      <VisionTrainerStudio onActivateTrainedModel={onUpdateModelConfig} />
    </div>
  );
};
