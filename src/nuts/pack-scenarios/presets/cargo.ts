import type { Preset } from '../../preset.js';
import { type Box, packPreset } from '../helpers.js';

export function isoPallets(): Preset[] {
  const eur: Box[] = Array.from({ length: 11 }, (_, i) => [80, 120, `EUR pallet ${i + 1}`]);
  const industrial: Box[] = Array.from({ length: 22 }, (_, i) => [100, 120, `ISO pallet ${i + 1}`]);
  return [
    packPreset({
      id: 'iso-20ft-eur-pallets',
      css: PALLET_CSS,
      source:
        '20ft ISO dry container floor, 235×590cm inside; EUR pallets 80×120cm, turned wherever that fits more',
      stress:
        'upright, 2 across × 4 deep = 8 fit; a loader gets 11 with a lengthwise row of 4 beside a turned row of 7',
      description:
        "A standard 20-foot shipping container has a floor about 2.35 meters wide and 5.9 meters long. Europe's standard EUR pallet measures 0.8 by 1.2 meters, and loaders get 11 of them onto that floor by turning some sideways.",
      viewport: { w: 235, h: 590 },
      strategy: 'skyline',
      config: { rotate: true, overflowMode: 'unplaced' },
      boxes: eur,
    }),
    packPreset({
      id: 'iso-40ft-industrial-pallets',
      css: PALLET_CSS,
      source:
        '40ft ISO dry container floor, 235×1203cm inside; 100×120cm ISO pallets, turned wherever that fits more',
      stress:
        'upright, 2 across × 10 deep gives the published 20; turning one row fits 100 + 120 across and 22 in all',
      description:
        'A 40-foot shipping container has a floor about 2.35 meters wide and 12 meters long. The 1.0 by 1.2 meter pallet common in industry fits two across, and shipping guides quote about 20 of them per container, stacked one high.',
      viewport: { w: 235, h: 1203 },
      strategy: 'skyline',
      config: { rotate: true, overflowMode: 'unplaced' },
      boxes: industrial,
    }),
  ];
}

export function vanLoad(): Preset {
  // Approximate flat-pack package footprints (cm), width across the van, length along it.
  const boxes: Box[] = [
    [60, 202, 'wardrobe frame box'],
    [60, 202, 'wardrobe frame box'],
    [41, 149, 'cube shelf 2×4'],
    [41, 149, 'cube shelf 2×4'],
    [80, 158, 'bed base'],
    [34, 202, 'bookcase 80'],
    [34, 202, 'bookcase 80'],
    [28, 202, 'bookcase 40'],
    [55, 110, 'desk top'],
    [37, 77, 'chest of drawers'],
    [48, 60, 'office chair'],
    [36, 36, 'lamp'],
    [58, 58, 'nightstand'],
    [58, 58, 'nightstand'],
  ];
  return packPreset({
    id: 'flat-pack-van-floor',
    css: VAN_CSS,
    source:
      'Flat-pack furniture order on a long-wheelbase cargo van floor, ~178×330cm, approximate package footprints',
    stress:
      'long thin boxes of near-equal length on a bounded floor: shelf and skyline both load seven of fourteen boxes; skyline keeps its seven upright and discards a crosswise candidate that fits only five',
    description:
      "A long-wheelbase cargo van has a load floor roughly 1.8 meters wide and 3.3 meters long. A flat-pack furniture delivery fills it with long, narrow boxes, such as wardrobe panels, bookcases and a bed base, laid flat along the van's length, with smaller boxes like nightstands and a chair in the gaps. The loader may turn a box crosswise, and what does not fit waits for the next trip.",
    viewport: { w: 178, h: 330 },
    strategy: 'skyline',
    config: { rotate: true, overflowMode: 'unplaced' },
    boxes,
  });
}

const PALLET_CSS = `
.windease-zone {
  border: 3px solid #6b7b85;
  border-radius: 0;
  background: repeating-linear-gradient(90deg, #7a5536 0 30px, #5f412a 30px 32px);
}
.exotic-pack__box {
  border: 1px solid #6e4f2c;
  background: repeating-linear-gradient(#e0bd85 0 12px, #8a6a45 12px 16px);
}
.exotic-pack__label { color: #3b2a16; font: bold 11px system-ui, sans-serif; }
`;

const VAN_CSS = `
.windease-zone {
  border: 0;
  border-radius: 6px;
  background: repeating-linear-gradient(#4a4d50 0 10px, #3d4043 10px 12px);
}
.exotic-pack__box {
  border: 1px solid #8a6a3c;
  background: linear-gradient(90deg, #0000 calc(50% - 6px), #d8c9a6 0 calc(50% + 6px), #0000 0), #c49a5c;
}
.exotic-pack__label { color: #3b2a16; font: bold 11px system-ui, sans-serif; }
`;
