import type { DiseaseKnowledgeEntry } from '../types/agriculture';

const DISEASE_KB: DiseaseKnowledgeEntry[] = [
  {
    diseaseName: 'Rice Blast',
    pathogenType: 'Fungal (Magnaporthe oryzae)',
    description:
      'A major fungal foliar disease causing diamond-shaped gray-green lesions with dark brown borders on rice leaves, nodes, and panicles.',
    symptoms:
      'Spindle-shaped spots with whitish-gray centers on leaves; neck rot near panicle base under prolonged leaf wetness.',
    preventiveMeasures: [
      'Use blast-resistant rice cultivars suited to the local agro-climatic zone.',
      'Avoid excessive split nitrogen fertilization that promotes lush, susceptible foliage.',
      'Maintain balanced field drainage and avoid prolonged stagnant humidity.',
    ],
    managementSuggestions: [
      'Scout early at tillering and booting stages; remove severely infected volunteer plants.',
      'Consult local agricultural extension guidelines for approved fungicide thresholds if incidence exceeds economic threshold.',
    ],
  },
  {
    diseaseName: 'Bacterial Leaf Blight',
    pathogenType: 'Bacterial (Xanthomonas oryzae)',
    description:
      'Water-soaked yellow-to-straw stripes starting from leaf tips or margins, leading to premature leaf drying.',
    symptoms:
      'Pale yellow undulating lesions along leaf margins; milky bacterial ooze on young lesions in humid mornings.',
    preventiveMeasures: [
      'Plant certified disease-free seed and resistant varieties.',
      'Ensure clean irrigation channels and avoid excess nitrogen application.',
    ],
    managementSuggestions: [
      'Drain excess standing water temporarily where agronomically safe.',
      'Sanitize field tools between infected and healthy plots to limit spread.',
    ],
  },
  {
    diseaseName: 'Early Blight',
    pathogenType: 'Fungal (Alternaria solani)',
    description:
      'Common foliar disease in tomato and potato characterized by dark concentric ring lesions ("target spots") on older leaves.',
    symptoms:
      'Circular dark brown lesions with concentric rings surrounded by yellow chlorotic halos on lower foliage.',
    preventiveMeasures: [
      'Practice 2–3 year crop rotation with non-solanaceous crops.',
      'Use drip irrigation instead of overhead watering to keep foliage dry.',
      'Mulch soil surface to reduce splash dispersal of spores.',
    ],
    managementSuggestions: [
      'Prune and safely dispose of severely affected lower leaves.',
      'Follow extension-recommended protectant spray schedules when weather favors infection.',
    ],
  },
  {
    diseaseName: 'Late Blight',
    pathogenType: 'Oomycete (Phytophthora infestans)',
    description:
      'Rapidly spreading cool-wet weather disease on potato and tomato causing water-soaked necrotic patches and white sporulation.',
    symptoms:
      'Irregular pale-green to dark-brown water-soaked leaf blotches with white downy growth on leaf undersides.',
    preventiveMeasures: [
      'Plant certified blight-free seed tubers or transplants.',
      'Space rows for good canopy airflow and avoid late-evening overhead irrigation.',
    ],
    managementSuggestions: [
      'Isolate and remove infected plants immediately to prevent rapid field-wide spread.',
      'Monitor local blight advisories during cool, humid periods.',
    ],
  },
  {
    diseaseName: 'Northern Leaf Blight',
    pathogenType: 'Fungal (Exserohilum turcicum)',
    description:
      'Fungal disease in maize producing long, elliptical, grayish-green to tan cigar-shaped lesions on leaves.',
    symptoms:
      'Cigar-shaped lesions (2.5–15 cm) running parallel to leaf veins, coalescing under high humidity.',
    preventiveMeasures: [
      'Select hybrids with rated resistance to Northern Corn Leaf Blight.',
      'Incorporate or manage infected crop residue after harvest.',
    ],
    managementSuggestions: [
      'Assess lesion progression from silking to grain fill to inform future hybrid selection.',
    ],
  },
  {
    diseaseName: 'Leaf Rust',
    pathogenType: 'Fungal (Puccinia spp.)',
    description:
      'Rust pustules on wheat or cereal leaves reducing photosynthetic area and grain-filling efficiency.',
    symptoms:
      'Small orange-brown powdery pustules scattered primarily on the upper leaf surface.',
    preventiveMeasures: [
      'Grow rust-resistant wheat cultivars and diversify genetic resistance across seasons.',
      'Eliminate volunteer cereal hosts prior to planting.',
    ],
    managementSuggestions: [
      'Inspect flag leaves during boot-to-heading stages and follow regional extension thresholds.',
    ],
  },
  {
    diseaseName: 'Tikka Leaf Spot',
    pathogenType: 'Fungal (Cercospora arachidicola / Cercosporidium personatum)',
    description:
      'Circular dark brown to black spots on groundnut (peanut) leaves causing premature defoliation.',
    symptoms:
      'Dark circular lesions often bordered by a yellow halo on upper leaf surfaces.',
    preventiveMeasures: [
      'Rotate groundnut with cereals such as maize or sorghum.',
      'Remove post-harvest crop debris from the field.',
    ],
    managementSuggestions: [
      'Monitor lower canopy from 30 days after sowing during warm humid spells.',
    ],
  },
  {
    diseaseName: 'Anthracnose',
    pathogenType: 'Fungal (Colletotrichum spp.)',
    description:
      'Sunken dark necrotic spots on chilli, tomato, or leaves that expand rapidly under warm, rainy conditions.',
    symptoms:
      'Dark circular sunken lesions on leaves or fruits, sometimes with concentric spore rings.',
    preventiveMeasures: [
      'Use clean, treated seed and well-drained raised beds.',
      'Avoid working in fields when foliage is wet.',
    ],
    managementSuggestions: [
      'Remove infected plant debris and maintain balanced potassium nutrition.',
    ],
  },
  {
    diseaseName: 'Brown Spot',
    pathogenType: 'Fungal (Bipolaris oryzae)',
    description:
      'Oval dark brown lesions with yellow halos on rice foliage, often linked to potassium or silicon deficiency and moisture stress.',
    symptoms:
      'Circular-to-oval dark brown spots across leaf blades and glumes, coalescing on lower leaves.',
    preventiveMeasures: [
      'Ensure balanced NPK plus silicate soil nutrition and use clean treated seed.',
      'Avoid severe water stress during active tillering and panicle initiation.',
    ],
    managementSuggestions: [
      'Correct potassium deficiency based on soil tests and remove heavily blighted crop residue after harvest.',
    ],
  },
  {
    diseaseName: 'Ragi Blast',
    pathogenType: 'Fungal (Pyricularia grisea)',
    description:
      'Destructive fungal disease of finger millet (ragi) causing diamond-shaped grayish-white leaf lesions, neck blast, and finger blast.',
    symptoms:
      'Spindle-shaped necrotic spots with pale gray centers on leaves and blackened neck/earhead fingers.',
    preventiveMeasures: [
      'Cultivate blast-tolerant finger millet varieties and maintain recommended plant spacing.',
      'Avoid excessive nitrogen top-dressing before rainy spells.',
    ],
    managementSuggestions: [
      'Scout earhead emergence closely and follow regional agricultural extension advisories for neck and finger blast.',
    ],
  },
  {
    diseaseName: 'Cercospora Leaf Spot',
    pathogenType: 'Fungal (Cercospora spp.)',
    description:
      'Circular tan-to-gray frogeye lesions with dark borders affecting chilli, sugarcane, and maize foliage under warm humid weather.',
    symptoms:
      'Discrete gray-centered leaf spots bordered by dark reddish-brown rings that lead to premature leaf drop.',
    preventiveMeasures: [
      'Rotate susceptible crops and improve inter-row airflow to shorten leaf wetness duration.',
      'Water at the root zone in morning hours rather than late-day overhead spraying.',
    ],
    managementSuggestions: [
      'Remove heavily spotted older leaves and keep mulch intact to reduce soil splash.',
    ],
  },
  {
    diseaseName: 'Powdery Mildew',
    pathogenType: 'Fungal (Blumeria graminis / Leveillula taurica)',
    description:
      'White-to-gray talcum-like mycelial patches on upper leaf surfaces of wheat, chilli, and field crops that curb photosynthesis.',
    symptoms:
      'Powdery white colonies on leaves that turn dull gray-brown over time, accompanied by leaf chlorosis.',
    preventiveMeasures: [
      'Plant mildew-resistant cultivars and avoid overly dense canopy stands.',
      'Balance nitrogen rates to avoid succulent, mildew-prone foliage.',
    ],
    managementSuggestions: [
      'Inspect dense lower canopies early during cool dry days followed by humid nights and consult extension thresholds.',
    ],
  },
];

export function isHealthyClassName(label: string): boolean {
  const norm = label.trim().toLowerCase();
  return (
    norm === 'healthy' ||
    norm.endsWith('_healthy') ||
    norm.endsWith(' healthy') ||
    norm.includes('___healthy')
  );
}

export function lookupDiseaseKnowledge(predictedLabel: string): DiseaseKnowledgeEntry | null {
  if (isHealthyClassName(predictedLabel)) return null;
  const norm = predictedLabel.toLowerCase().replace(/[_-]+/g, ' ');

  for (const entry of DISEASE_KB) {
    const target = entry.diseaseName.toLowerCase();
    if (norm.includes(target)) {
      return entry;
    }
  }

  if (norm.includes('ragi') && norm.includes('blast')) return DISEASE_KB[9];
  if (norm.includes('blast')) return DISEASE_KB[0];
  if (norm.includes('bacterial') && norm.includes('blight')) return DISEASE_KB[1];
  if (norm.includes('brown') && norm.includes('spot')) return DISEASE_KB[8];
  if (norm.includes('early') && norm.includes('blight')) return DISEASE_KB[2];
  if (norm.includes('late') && norm.includes('blight')) return DISEASE_KB[3];
  if (norm.includes('northern') || norm.includes('turcicum')) return DISEASE_KB[4];
  if (norm.includes('rust')) return DISEASE_KB[5];
  if (norm.includes('tikka')) return DISEASE_KB[6];
  if (norm.includes('cercospora')) return DISEASE_KB[10];
  if (norm.includes('mildew') || norm.includes('powdery')) return DISEASE_KB[11];
  if (norm.includes('leaf spot')) return DISEASE_KB[6];
  if (norm.includes('anthracnose')) return DISEASE_KB[7];

  return null;
}
