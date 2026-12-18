import { type Preset, styled, titles } from '../../preset.js';
import { w } from '../helpers.js';

const OBSIDIAN_CSS = `
.xs-zone { background: #1e1e1e; }
[data-affordance] { background: #363636; }
.xs-pane { border: 0; background: #262626; color: #dadada; font: 13px Inter, system-ui, sans-serif; }
.xs-pane__title { background: none; border-bottom: 1px solid #363636; color: #a88bfa; font-weight: 500; }
.xs-pane.ob-editor { background: #1e1e1e; padding: 24px min(32px, 12.5%); max-width: calc(700px + 2 * 32px); margin-inline: auto; }
.ob-editor .xs-pane__title { border: 0; color: #dadada; font: 700 26px Inter, system-ui, sans-serif; }
`;

export const OBSIDIAN_PRESETS: Preset[] = [
  styled(
    {
      id: 'obsidian-readable-line',
      source:
        'Obsidian with both sidebars open and "Readable line length" capping the note at 700px',
      stress: 'a flexible note pane with centered, capped content between two resizable sidebars',
      description:
        "Obsidian, a note-taking app, shows a file list in the left sidebar, the open note in the middle and a right sidebar for panels such as the note's outline. Users drag a sidebar's edge to resize it and collapse either sidebar with a button. With \"Readable line length\" on, the note's text stops widening at a comfortable reading width and sits centered, leaving empty margins on a wide screen.",
      viewport: { w: 1920, h: 1080 },
      mechanics: {
        id: 'obsidian',
        strategy: 'strip',
        config: { axis: 'x', fill: true, resizeMode: 'neighbor' },
        children: [
          {
            id: 'ob-files',
            placement: { size: { w: 300 } },
            hints: { minSize: w(200) },
          },
          { id: 'ob-note', hints: { minSize: w(64) } },
          {
            id: 'ob-outline',
            placement: { size: { w: 300 } },
            hints: { minSize: w(200) },
          },
        ],
      },
      data: { nodes: titles({ 'ob-files': 'Files', 'ob-outline': 'Outline', 'ob-note': 'Note' }) },
    },
    OBSIDIAN_CSS,
    { 'ob-note': 'ob-editor' },
  ),
];
