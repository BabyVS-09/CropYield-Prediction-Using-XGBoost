import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

interface CropRect {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dst: string;
}

const ROOT = process.cwd();
const AI_ASSETS = path.join(ROOT, 'public', 'assets', 'aistudio');
const GEN_ASSETS = path.join(ROOT, 'src', 'assets', 'images');
const OUT_ROOT = path.join(ROOT, 'public', 'assets', 'specimens');

const GROUNDNUT = path.join(AI_ASSETS, 'Groundnut_eea274f6.jpg');
const SUGARCANE = path.join(AI_ASSETS, 'sugarcane_22ef7de0.jpg');
const POTATO = path.join(AI_ASSETS, 'potato_67aab4c5.jpg');
const MAIZE = path.join(AI_ASSETS, 'maize_c78b0d88.jpg');
const COTTON = path.join(AI_ASSETS, 'cotton_568ada5a.webp');
const WHEAT = path.join(AI_ASSETS, 'wheat_2efc5907.jpg');
const RAGI = path.join(AI_ASSETS, 'ragi_5a0344db.jpg');
const TOMATO = path.join(AI_ASSETS, 'tomatto_f0c5eb97.jpg');
const CHILLI = path.join(AI_ASSETS, 'chilli_image_e6bf818e.jpg');
const RICE = path.join(AI_ASSETS, 'rice_e56e58b9.png');

const GEN_RICE = path.join(GEN_ASSETS, 'crop_sample_rice_1796219299909.jpg');
const GEN_WHEAT = path.join(GEN_ASSETS, 'crop_sample_wheat_1796219301011.jpg');
const GEN_MAIZE = path.join(GEN_ASSETS, 'crop_sample_maize_1796219300987.jpg');
const GEN_HEALTHY = path.join(GEN_ASSETS, 'leaf_healthy_canopy_1796219302876.jpg');
const GEN_BLIGHT = path.join(GEN_ASSETS, 'leaf_diseased_blight_1796219301312.jpg');

const CROPS: CropRect[] = [
  // ======================== 10 CROPS ========================
  // RICE
  { src: RICE, x: 48, y: 74, w: 214, h: 212, dst: 'crop_rice/rice_01_blast.jpg' },
  { src: RICE, x: 326, y: 74, w: 214, h: 212, dst: 'crop_rice/rice_02_blight.jpg' },
  { src: RICE, x: 602, y: 74, w: 214, h: 212, dst: 'crop_rice/rice_03_brownspot.jpg' },
  { src: RICE, x: 48, y: 332, w: 214, h: 212, dst: 'crop_rice/rice_04_deadheart.jpg' },
  { src: RICE, x: 602, y: 332, w: 214, h: 212, dst: 'crop_rice/rice_05_smut.jpg' },
  { src: GEN_RICE, x: 0, y: 0, w: 1024, h: 1024, dst: 'crop_rice/rice_06_canopy.jpg' },

  // RAGI
  { src: RAGI, x: 18, y: 20, w: 348, h: 312, dst: 'crop_ragi/ragi_01_full.jpg' },
  { src: RAGI, x: 42, y: 135, w: 155, h: 195, dst: 'crop_ragi/ragi_02_leaf.jpg' },
  { src: RAGI, x: 148, y: 36, w: 212, h: 274, dst: 'crop_ragi/ragi_03_earhead.jpg' },
  { src: RAGI, x: 24, y: 40, w: 240, h: 280, dst: 'crop_ragi/ragi_04_stalk.jpg' },
  { src: RAGI, x: 80, y: 18, w: 280, h: 295, dst: 'crop_ragi/ragi_05_panicle.jpg' },

  // WHEAT
  { src: WHEAT, x: 4, y: 14, w: 86, h: 104, dst: 'crop_wheat/wheat_01_mildew.jpg' },
  { src: WHEAT, x: 218, y: 14, w: 86, h: 104, dst: 'crop_wheat/wheat_02_rust.jpg' },
  { src: WHEAT, x: 325, y: 14, w: 86, h: 104, dst: 'crop_wheat/wheat_03_healthy1.jpg' },
  { src: WHEAT, x: 432, y: 140, w: 86, h: 104, dst: 'crop_wheat/wheat_04_healthy2.jpg' },
  { src: WHEAT, x: 325, y: 268, w: 86, h: 104, dst: 'crop_wheat/wheat_05_field.jpg' },
  { src: GEN_WHEAT, x: 0, y: 0, w: 1024, h: 1024, dst: 'crop_wheat/wheat_06_ears.jpg' },

  // MAIZE
  { src: MAIZE, x: 2, y: 2, w: 138, h: 88, dst: 'crop_maize/maize_01_blight.jpg' },
  { src: MAIZE, x: 156, y: 121, w: 134, h: 86, dst: 'crop_maize/maize_02_rust.jpg' },
  { src: MAIZE, x: 303, y: 239, w: 127, h: 92, dst: 'crop_maize/maize_03_grayspot.jpg' },
  { src: MAIZE, x: 156, y: 363, w: 134, h: 82, dst: 'crop_maize/maize_04_healthy1.jpg' },
  { src: MAIZE, x: 303, y: 363, w: 127, h: 82, dst: 'crop_maize/maize_05_healthy2.jpg' },
  { src: GEN_MAIZE, x: 0, y: 0, w: 1024, h: 1024, dst: 'crop_maize/maize_06_cob.jpg' },

  // TOMATO
  { src: TOMATO, x: 50, y: 5, w: 510, h: 320, dst: 'crop_tomato/tomato_01_full.jpg' },
  { src: TOMATO, x: 60, y: 55, w: 235, h: 260, dst: 'crop_tomato/tomato_02_left.jpg' },
  { src: TOMATO, x: 245, y: 22, w: 305, h: 285, dst: 'crop_tomato/tomato_03_right.jpg' },
  { src: TOMATO, x: 135, y: 15, w: 300, h: 295, dst: 'crop_tomato/tomato_04_center.jpg' },
  { src: GEN_BLIGHT, x: 0, y: 0, w: 1024, h: 1024, dst: 'crop_tomato/tomato_05_blight.jpg' },

  // POTATO
  { src: POTATO, x: 5, y: 20, w: 50, h: 44, dst: 'crop_potato/potato_01_early1.jpg' },
  { src: POTATO, x: 125, y: 20, w: 50, h: 44, dst: 'crop_potato/potato_02_healthy1.jpg' },
  { src: POTATO, x: 185, y: 20, w: 50, h: 44, dst: 'crop_potato/potato_03_healthy2.jpg' },
  { src: POTATO, x: 65, y: 86, w: 50, h: 46, dst: 'crop_potato/potato_04_late1.jpg' },
  { src: POTATO, x: 65, y: 154, w: 50, h: 48, dst: 'crop_potato/potato_05_healthy3.jpg' },
  { src: POTATO, x: 185, y: 154, w: 50, h: 48, dst: 'crop_potato/potato_06_late2.jpg' },

  // COTTON (using rows 0, 1, 3, 4 - excluding noisy row 2 & sheared row 5)
  { src: COTTON, x: 56, y: 50, w: 96, h: 96, dst: 'crop_cotton/cotton_01_blight.jpg' },
  { src: COTTON, x: 170, y: 50, w: 96, h: 96, dst: 'crop_cotton/cotton_02_curl.jpg' },
  { src: COTTON, x: 284, y: 50, w: 96, h: 96, dst: 'crop_cotton/cotton_03_healthy.jpg' },
  { src: COTTON, x: 512, y: 162, w: 96, h: 96, dst: 'crop_cotton/cotton_04_hopper.jpg' },
  { src: COTTON, x: 626, y: 386, w: 96, h: 96, dst: 'crop_cotton/cotton_05_redding.jpg' },
  { src: COTTON, x: 170, y: 498, w: 96, h: 96, dst: 'crop_cotton/cotton_06_curl_zoom.jpg' },

  // SUGARCANE
  { src: SUGARCANE, x: 3, y: 22, w: 86, h: 188, dst: 'crop_sugarcane/sugarcane_01_cercospora.jpg' },
  { src: SUGARCANE, x: 110, y: 22, w: 95, h: 188, dst: 'crop_sugarcane/sugarcane_02_eyespot.jpg' },
  { src: SUGARCANE, x: 242, y: 22, w: 94, h: 188, dst: 'crop_sugarcane/sugarcane_03_healthy.jpg' },
  { src: SUGARCANE, x: 362, y: 22, w: 95, h: 188, dst: 'crop_sugarcane/sugarcane_04_redrot.jpg' },
  { src: SUGARCANE, x: 118, y: 241, w: 96, h: 188, dst: 'crop_sugarcane/sugarcane_05_yellow.jpg' },
  { src: SUGARCANE, x: 364, y: 241, w: 94, h: 188, dst: 'crop_sugarcane/sugarcane_06_blight.jpg' },

  // GROUNDNUT
  { src: GROUNDNUT, x: 5, y: 4, w: 118, h: 96, dst: 'crop_groundnut/groundnut_01_alternaria.jpg' },
  { src: GROUNDNUT, x: 392, y: 4, w: 118, h: 96, dst: 'crop_groundnut/groundnut_02_tikka.jpg' },
  { src: GROUNDNUT, x: 5, y: 133, w: 118, h: 96, dst: 'crop_groundnut/groundnut_03_pepperspot.jpg' },
  { src: GROUNDNUT, x: 134, y: 133, w: 118, h: 96, dst: 'crop_groundnut/groundnut_04_phyllosticta.jpg' },
  { src: GROUNDNUT, x: 134, y: 262, w: 118, h: 96, dst: 'crop_groundnut/groundnut_05_earlyspot.jpg' },
  { src: GROUNDNUT, x: 263, y: 262, w: 118, h: 96, dst: 'crop_groundnut/groundnut_06_latespot.jpg' },

  // CHILLI
  { src: CHILLI, x: 15, y: 8, w: 146, h: 148, dst: 'crop_chilli/chilli_01_healthy.jpg' },
  { src: CHILLI, x: 178, y: 8, w: 152, h: 148, dst: 'crop_chilli/chilli_02_tegulu.jpg' },
  { src: CHILLI, x: 348, y: 8, w: 154, h: 148, dst: 'crop_chilli/chilli_03_whitespots.jpg' },
  { src: CHILLI, x: 512, y: 8, w: 140, h: 148, dst: 'crop_chilli/chilli_04_gemini.jpg' },
  { src: CHILLI, x: 178, y: 200, w: 152, h: 148, dst: 'crop_chilli/chilli_05_cercospora.jpg' },
  { src: CHILLI, x: 348, y: 200, w: 154, h: 148, dst: 'crop_chilli/chilli_06_leafspot.jpg' },

  // ======================== DISEASES ========================
  // Healthy
  { src: GEN_HEALTHY, x: 0, y: 0, w: 1024, h: 1024, dst: 'disease_Healthy/healthy_01_canopy.jpg' },
  { src: CHILLI, x: 15, y: 8, w: 146, h: 148, dst: 'disease_Healthy/healthy_02_chilli.jpg' },
  { src: COTTON, x: 284, y: 50, w: 96, h: 96, dst: 'disease_Healthy/healthy_03_cotton.jpg' },
  { src: MAIZE, x: 156, y: 363, w: 134, h: 82, dst: 'disease_Healthy/healthy_04_maize.jpg' },
  { src: SUGARCANE, x: 242, y: 22, w: 94, h: 188, dst: 'disease_Healthy/healthy_05_sugarcane.jpg' },
  { src: WHEAT, x: 325, y: 14, w: 86, h: 104, dst: 'disease_Healthy/healthy_06_wheat.jpg' },
  { src: POTATO, x: 125, y: 20, w: 50, h: 44, dst: 'disease_Healthy/healthy_07_potato.jpg' },

  // Rice_Blast
  { src: RICE, x: 48, y: 74, w: 214, h: 212, dst: 'disease_Rice_Blast/rice_blast_01.jpg' },
  { src: RICE, x: 54, y: 82, w: 196, h: 190, dst: 'disease_Rice_Blast/rice_blast_02.jpg' },
  { src: RICE, x: 48, y: 592, w: 214, h: 212, dst: 'disease_Rice_Blast/rice_sheath_03.jpg' },

  // Bacterial_Leaf_Blight
  { src: RICE, x: 326, y: 74, w: 214, h: 212, dst: 'disease_Bacterial_Leaf_Blight/blb_01_rice.jpg' },
  { src: RICE, x: 326, y: 592, w: 214, h: 212, dst: 'disease_Bacterial_Leaf_Blight/blb_02_streak.jpg' },
  { src: SUGARCANE, x: 364, y: 241, w: 94, h: 188, dst: 'disease_Bacterial_Leaf_Blight/blb_03_sugarcane.jpg' },
  { src: COTTON, x: 56, y: 50, w: 96, h: 96, dst: 'disease_Bacterial_Leaf_Blight/blb_04_cotton.jpg' },

  // Brown_Spot
  { src: RICE, x: 602, y: 74, w: 214, h: 212, dst: 'disease_Brown_Spot/brownspot_01_rice.jpg' },
  { src: RICE, x: 612, y: 84, w: 194, h: 192, dst: 'disease_Brown_Spot/brownspot_02_rice_zoom.jpg' },
  { src: SUGARCANE, x: 110, y: 22, w: 95, h: 188, dst: 'disease_Brown_Spot/brownspot_03_eyespot.jpg' },

  // Early_Blight
  { src: GEN_BLIGHT, x: 0, y: 0, w: 1024, h: 1024, dst: 'disease_Early_Blight/earlyblight_01_tomato.jpg' },
  { src: TOMATO, x: 60, y: 55, w: 235, h: 260, dst: 'disease_Early_Blight/earlyblight_02_tomato_left.jpg' },
  { src: TOMATO, x: 245, y: 22, w: 305, h: 285, dst: 'disease_Early_Blight/earlyblight_03_tomato_right.jpg' },
  { src: POTATO, x: 5, y: 20, w: 50, h: 44, dst: 'disease_Early_Blight/earlyblight_04_potato1.jpg' },
  { src: POTATO, x: 5, y: 86, w: 50, h: 46, dst: 'disease_Early_Blight/earlyblight_05_potato2.jpg' },
  { src: POTATO, x: 5, y: 154, w: 50, h: 48, dst: 'disease_Early_Blight/earlyblight_06_potato3.jpg' },

  // Late_Blight
  { src: POTATO, x: 65, y: 86, w: 50, h: 46, dst: 'disease_Late_Blight/lateblight_01_potato1.jpg' },
  { src: POTATO, x: 125, y: 154, w: 50, h: 48, dst: 'disease_Late_Blight/lateblight_02_potato2.jpg' },
  { src: POTATO, x: 185, y: 154, w: 50, h: 48, dst: 'disease_Late_Blight/lateblight_03_potato3.jpg' },
  { src: MAIZE, x: 2, y: 2, w: 138, h: 88, dst: 'disease_Late_Blight/lateblight_04_maize.jpg' },

  // Leaf_Rust
  { src: MAIZE, x: 156, y: 121, w: 134, h: 86, dst: 'disease_Leaf_Rust/rust_01_maize1.jpg' },
  { src: MAIZE, x: 303, y: 121, w: 127, h: 86, dst: 'disease_Leaf_Rust/rust_02_maize2.jpg' },
  { src: WHEAT, x: 218, y: 14, w: 86, h: 104, dst: 'disease_Leaf_Rust/rust_03_wheat.jpg' },
  { src: GROUNDNUT, x: 392, y: 133, w: 118, h: 96, dst: 'disease_Leaf_Rust/rust_04_groundnut.jpg' },
  { src: SUGARCANE, x: 3, y: 241, w: 94, h: 188, dst: 'disease_Leaf_Rust/rust_05_sugarcane.jpg' },

  // Tikka_Leaf_Spot
  { src: GROUNDNUT, x: 392, y: 4, w: 118, h: 96, dst: 'disease_Tikka_Leaf_Spot/tikka_01_groundnut.jpg' },
  { src: GROUNDNUT, x: 134, y: 262, w: 118, h: 96, dst: 'disease_Tikka_Leaf_Spot/tikka_02_earlyspot.jpg' },
  { src: GROUNDNUT, x: 263, y: 262, w: 118, h: 96, dst: 'disease_Tikka_Leaf_Spot/tikka_03_latespot.jpg' },
  { src: GROUNDNUT, x: 134, y: 133, w: 118, h: 96, dst: 'disease_Tikka_Leaf_Spot/tikka_04_phyllo.jpg' },

  // Ragi_Blast
  { src: RAGI, x: 18, y: 20, w: 348, h: 312, dst: 'disease_Ragi_Blast/ragiblast_01_full.jpg' },
  { src: RAGI, x: 42, y: 135, w: 155, h: 195, dst: 'disease_Ragi_Blast/ragiblast_02_leaf.jpg' },
  { src: RAGI, x: 148, y: 36, w: 212, h: 274, dst: 'disease_Ragi_Blast/ragiblast_03_earhead.jpg' },

  // Cercospora_Leaf_Spot
  { src: SUGARCANE, x: 3, y: 22, w: 86, h: 188, dst: 'disease_Cercospora_Leaf_Spot/cercospora_01_sugarcane.jpg' },
  { src: CHILLI, x: 178, y: 200, w: 152, h: 148, dst: 'disease_Cercospora_Leaf_Spot/cercospora_02_chilli.jpg' },
  { src: CHILLI, x: 348, y: 200, w: 154, h: 148, dst: 'disease_Cercospora_Leaf_Spot/cercospora_03_leafspot.jpg' },
  { src: MAIZE, x: 156, y: 239, w: 134, h: 92, dst: 'disease_Cercospora_Leaf_Spot/cercospora_04_maize.jpg' },

  // Powdery_Mildew
  { src: WHEAT, x: 4, y: 14, w: 86, h: 104, dst: 'disease_Powdery_Mildew/mildew_01_wheat1.jpg' },
  { src: WHEAT, x: 111, y: 14, w: 86, h: 104, dst: 'disease_Powdery_Mildew/mildew_02_wheat2.jpg' },
  { src: WHEAT, x: 432, y: 14, w: 86, h: 104, dst: 'disease_Powdery_Mildew/mildew_03_wheat3.jpg' },
  { src: CHILLI, x: 348, y: 8, w: 154, h: 148, dst: 'disease_Powdery_Mildew/mildew_04_chilli_white.jpg' },

  // ======================== HEALTH (Healthy vs Diseased) ========================
  // Health -> Healthy
  { src: GEN_HEALTHY, x: 0, y: 0, w: 1024, h: 1024, dst: 'health_Healthy/healthy_01_canopy.jpg' },
  { src: GEN_RICE, x: 0, y: 0, w: 1024, h: 1024, dst: 'health_Healthy/healthy_02_rice.jpg' },
  { src: GEN_WHEAT, x: 0, y: 0, w: 1024, h: 1024, dst: 'health_Healthy/healthy_03_wheat.jpg' },
  { src: GEN_MAIZE, x: 0, y: 0, w: 1024, h: 1024, dst: 'health_Healthy/healthy_04_maize_cob.jpg' },
  { src: CHILLI, x: 15, y: 8, w: 146, h: 148, dst: 'health_Healthy/healthy_05_chilli.jpg' },
  { src: COTTON, x: 284, y: 50, w: 96, h: 96, dst: 'health_Healthy/healthy_06_cotton.jpg' },
  { src: MAIZE, x: 156, y: 363, w: 134, h: 82, dst: 'health_Healthy/healthy_07_maize_leaf.jpg' },
  { src: MAIZE, x: 303, y: 363, w: 127, h: 82, dst: 'health_Healthy/healthy_08_maize_leaf2.jpg' },
  { src: SUGARCANE, x: 242, y: 22, w: 94, h: 188, dst: 'health_Healthy/healthy_09_sugarcane.jpg' },
  { src: WHEAT, x: 325, y: 14, w: 86, h: 104, dst: 'health_Healthy/healthy_10_wheat_leaf.jpg' },
  { src: POTATO, x: 125, y: 20, w: 50, h: 44, dst: 'health_Healthy/healthy_11_potato1.jpg' },
  { src: POTATO, x: 185, y: 20, w: 50, h: 44, dst: 'health_Healthy/healthy_12_potato2.jpg' },

  // Health -> Diseased
  { src: GEN_BLIGHT, x: 0, y: 0, w: 1024, h: 1024, dst: 'health_Diseased/diseased_01_tomato_blight.jpg' },
  { src: TOMATO, x: 50, y: 5, w: 510, h: 320, dst: 'health_Diseased/diseased_02_tomato_yellow.jpg' },
  { src: RICE, x: 602, y: 74, w: 214, h: 212, dst: 'health_Diseased/diseased_03_rice_brownspot.jpg' },
  { src: RICE, x: 326, y: 74, w: 214, h: 212, dst: 'health_Diseased/diseased_04_rice_blight.jpg' },
  { src: RAGI, x: 42, y: 135, w: 155, h: 195, dst: 'health_Diseased/diseased_05_ragi_blast.jpg' },
  { src: GROUNDNUT, x: 134, y: 133, w: 118, h: 96, dst: 'health_Diseased/diseased_06_groundnut.jpg' },
  { src: GROUNDNUT, x: 263, y: 262, w: 118, h: 96, dst: 'health_Diseased/diseased_07_groundnut_late.jpg' },
  { src: MAIZE, x: 303, y: 239, w: 127, h: 92, dst: 'health_Diseased/diseased_08_maize_grayspot.jpg' },
  { src: POTATO, x: 5, y: 86, w: 50, h: 46, dst: 'health_Diseased/diseased_09_potato_blight.jpg' },
  { src: CHILLI, x: 348, y: 200, w: 154, h: 148, dst: 'health_Diseased/diseased_10_chilli_spot.jpg' },
  { src: SUGARCANE, x: 118, y: 241, w: 96, h: 188, dst: 'health_Diseased/diseased_11_sugarcane_yellow.jpg' },
  { src: WHEAT, x: 218, y: 14, w: 86, h: 104, dst: 'health_Diseased/diseased_12_wheat_rust.jpg' },
];

function main() {
  if (fs.existsSync(OUT_ROOT)) {
    fs.rmSync(OUT_ROOT, { recursive: true, force: true });
  }
  fs.mkdirSync(OUT_ROOT, { recursive: true });

  for (const item of CROPS) {
    if (!fs.existsSync(item.src)) {
      throw new Error(`Missing source image: ${item.src}`);
    }
    const outPath = path.join(OUT_ROOT, item.dst);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    execFileSync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      item.src,
      '-vf',
      `crop=${item.w}:${item.h}:${item.x}:${item.y},scale=160:160:flags=bicubic`,
      '-q:v',
      '2',
      outPath,
    ]);
  }

  const dirs = fs.readdirSync(OUT_ROOT).sort();
  let total = 0;
  for (const d of dirs) {
    const files = fs.readdirSync(path.join(OUT_ROOT, d));
    total += files.length;
    console.log(`  ${d}: ${files.length} specimens`);
  }
  console.log(`Extracted ${total} clean 160x160 specimens into public/assets/specimens/`);
}

main();
