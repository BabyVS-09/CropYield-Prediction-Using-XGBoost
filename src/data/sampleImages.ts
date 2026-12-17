import type { UploadedImageItem } from '../types/agriculture';

export const HERO_FIELD_IMAGE_URL = '/src/assets/images/hero_agronomy_field_1796219299769.jpg';

export interface BuiltInSpecimenImage {
  id: string;
  label: string;
  category: 'crop' | 'disease' | 'health';
  subtitle: string;
  fileName: string;
  url: string;
}

export const BUILTIN_SPECIMEN_IMAGES: BuiltInSpecimenImage[] = [
  // 10 Trained Crop Specimens
  {
    id: 'spec_rice',
    label: 'Rice',
    category: 'crop',
    subtitle: 'Paddy foliage & panicles',
    fileName: 'rice_specimen.jpg',
    url: '/assets/specimens/crop_rice/rice_01_blast.jpg',
  },
  {
    id: 'spec_ragi',
    label: 'Ragi',
    category: 'crop',
    subtitle: 'Finger millet earhead',
    fileName: 'ragi_specimen.jpg',
    url: '/assets/specimens/crop_ragi/ragi_01_full.jpg',
  },
  {
    id: 'spec_wheat',
    label: 'Wheat',
    category: 'crop',
    subtitle: 'Cereal flag leaves',
    fileName: 'wheat_specimen.jpg',
    url: '/assets/specimens/crop_wheat/wheat_03_healthy1.jpg',
  },
  {
    id: 'spec_maize',
    label: 'Maize',
    category: 'crop',
    subtitle: 'Corn leaf lamina',
    fileName: 'maize_specimen.jpg',
    url: '/assets/specimens/crop_maize/maize_04_healthy1.jpg',
  },
  {
    id: 'spec_tomato',
    label: 'Tomato',
    category: 'crop',
    subtitle: 'Compound tomato leaflets',
    fileName: 'tomato_specimen.jpg',
    url: '/assets/specimens/crop_tomato/tomato_01_full.jpg',
  },
  {
    id: 'spec_potato',
    label: 'Potato',
    category: 'crop',
    subtitle: 'Solanum foliage specimen',
    fileName: 'potato_specimen.jpg',
    url: '/assets/specimens/crop_potato/potato_02_healthy1.jpg',
  },
  {
    id: 'spec_cotton',
    label: 'Cotton',
    category: 'crop',
    subtitle: 'Broad palmate cotton leaf',
    fileName: 'cotton_specimen.jpg',
    url: '/assets/specimens/crop_cotton/cotton_03_healthy.jpg',
  },
  {
    id: 'spec_sugarcane',
    label: 'Sugarcane',
    category: 'crop',
    subtitle: 'Midrib cane blade',
    fileName: 'sugarcane_specimen.jpg',
    url: '/assets/specimens/crop_sugarcane/sugarcane_03_healthy.jpg',
  },
  {
    id: 'spec_groundnut',
    label: 'Groundnut',
    category: 'crop',
    subtitle: 'Pinnate peanut leaflets',
    fileName: 'groundnut_specimen.jpg',
    url: '/assets/specimens/crop_groundnut/groundnut_02_tikka.jpg',
  },
  {
    id: 'spec_chilli',
    label: 'Chilli',
    category: 'crop',
    subtitle: 'Capsicum leaf blade',
    fileName: 'chilli_specimen.jpg',
    url: '/assets/specimens/crop_chilli/chilli_01_healthy.jpg',
  },

  // Trained Leaf Disease Specimens
  {
    id: 'spec_rice_blast',
    label: 'Rice_Blast',
    category: 'disease',
    subtitle: 'Spindle blast leaf lesions',
    fileName: 'rice_blast_specimen.jpg',
    url: '/assets/specimens/disease_Rice_Blast/rice_blast_01.jpg',
  },
  {
    id: 'spec_bacterial_blight',
    label: 'Bacterial_Leaf_Blight',
    category: 'disease',
    subtitle: 'Water-soaked marginal blight',
    fileName: 'bacterial_leaf_blight_specimen.jpg',
    url: '/assets/specimens/disease_Bacterial_Leaf_Blight/blb_01_rice.jpg',
  },
  {
    id: 'spec_brown_spot',
    label: 'Brown_Spot',
    category: 'disease',
    subtitle: 'Oval brown halos on paddy',
    fileName: 'brown_spot_specimen.jpg',
    url: '/assets/specimens/disease_Brown_Spot/brownspot_01_rice.jpg',
  },
  {
    id: 'spec_blight',
    label: 'Early_Blight',
    category: 'disease',
    subtitle: 'Alternaria blight necrosis',
    fileName: 'early_blight_specimen.jpg',
    url: '/assets/specimens/disease_Early_Blight/earlyblight_02_tomato_left.jpg',
  },
  {
    id: 'spec_late_blight',
    label: 'Late_Blight',
    category: 'disease',
    subtitle: 'Rapid water-soaked rot',
    fileName: 'late_blight_specimen.jpg',
    url: '/assets/specimens/disease_Late_Blight/lateblight_01_potato1.jpg',
  },
  {
    id: 'spec_leaf_rust',
    label: 'Leaf_Rust',
    category: 'disease',
    subtitle: 'Orange-brown rust pustules',
    fileName: 'leaf_rust_specimen.jpg',
    url: '/assets/specimens/disease_Leaf_Rust/rust_01_maize1.jpg',
  },
  {
    id: 'spec_tikka',
    label: 'Tikka_Leaf_Spot',
    category: 'disease',
    subtitle: 'Groundnut Cercospora halos',
    fileName: 'tikka_leaf_spot_specimen.jpg',
    url: '/assets/specimens/disease_Tikka_Leaf_Spot/tikka_01_groundnut.jpg',
  },
  {
    id: 'spec_ragi_blast',
    label: 'Ragi_Blast',
    category: 'disease',
    subtitle: 'Millet leaf & neck blast',
    fileName: 'ragi_blast_specimen.jpg',
    url: '/assets/specimens/disease_Ragi_Blast/ragiblast_02_leaf.jpg',
  },
  {
    id: 'spec_cercospora',
    label: 'Cercospora_Leaf_Spot',
    category: 'disease',
    subtitle: 'Frogeye necrotic leaf spots',
    fileName: 'cercospora_spot_specimen.jpg',
    url: '/assets/specimens/disease_Cercospora_Leaf_Spot/cercospora_02_chilli.jpg',
  },
  {
    id: 'spec_powdery_mildew',
    label: 'Powdery_Mildew',
    category: 'disease',
    subtitle: 'White fungal leaf coating',
    fileName: 'powdery_mildew_specimen.jpg',
    url: '/assets/specimens/disease_Powdery_Mildew/mildew_01_wheat1.jpg',
  },

  // Healthy Leaf Specimen
  {
    id: 'spec_healthy_leaf',
    label: 'Healthy',
    category: 'health',
    subtitle: 'Intact healthy green leaf',
    fileName: 'healthy_leaf_specimen.jpg',
    url: '/assets/specimens/disease_Healthy/healthy_02_chilli.jpg',
  },
];

export async function loadBuiltInSpecimenAsUpload(
  spec: BuiltInSpecimenImage
): Promise<UploadedImageItem> {
  const res = await fetch(spec.url);
  if (!res.ok) {
    throw new Error(`Could not load specimen image "${spec.fileName}".`);
  }
  const blob = await res.blob();
  const file = new File([blob], spec.fileName, { type: blob.type || 'image/jpeg' });
  const previewUrl = URL.createObjectURL(file);

  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 160, height: 160 });
    img.src = previewUrl;
  });

  return {
    id: `spec_${spec.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fileName: spec.fileName,
    mimeType: file.type,
    sizeBytes: file.size,
    previewUrl,
    naturalWidth: dims.width,
    naturalHeight: dims.height,
    file,
  };
}
