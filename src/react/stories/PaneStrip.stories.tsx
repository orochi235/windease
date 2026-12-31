export default { title: 'Pane strip' };

import type { Story } from '@ladle/react';
import { useState } from 'react';
import { PaneStrip, type StripPane } from '../index.js';
import '../styles.css';
import './strip.css';

const PANES: StripPane[] = [
  { id: 'files', title: 'Files', content: 'files', size: 180, min: 80 },
  { id: 'main', title: 'Main', content: 'main', fill: true, min: 120 },
  { id: 'outline', title: 'Outline', content: 'outline', size: 160, min: 80 },
];

/**
 * An app's rail, stage, and sidebar. `main` fills, the other two keep the width they were dragged to, and the line
 * below is what the app would save: it changes once a drag or a held arrow key ends.
 */
export const SavedSizes: Story = () => {
  const [width, setWidth] = useState(720);
  const [open, setOpen] = useState(true);
  const [folded, setFolded] = useState(false);
  const [sizes, setSizes] = useState<Readonly<Record<string, number>>>({});
  const [saves, setSaves] = useState(0);
  const panes = PANES.map((pane) => ({
    ...pane,
    hidden: pane.id === 'outline' && !open,
    folded: pane.id === 'files' && folded,
    content: (
      <div data-testid={`pane-${pane.id}`} style={{ height: '100%', background: '#eef1f6' }}>
        {pane.title}
      </div>
    ),
  }));
  return (
    <>
      <div className="strip-controls">
        <label>
          width{' '}
          <input
            type="range"
            min={400}
            max={1100}
            value={width}
            data-testid="pane-strip-width"
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </label>
        <label>
          <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> show
          Outline
        </label>
        <label>
          <input type="checkbox" checked={folded} onChange={(e) => setFolded(e.target.checked)} />{' '}
          fold Files
        </label>
      </div>
      <div style={{ width, height: 160 }}>
        <PaneStrip
          axis="x"
          panes={panes}
          sizes={sizes}
          onSizesChange={(next) => {
            setSizes(next);
            setSaves((n) => n + 1);
          }}
          style={{ height: '100%' }}
        />
      </div>
      <p className="strip-hint">
        Saved <span data-testid="pane-strip-saves">{saves}</span> times:{' '}
        <span data-testid="pane-strip-sizes">
          {Object.entries(sizes)
            .map(([id, size]) => `${id} ${Math.round(size)}`)
            .join(', ') || 'nothing yet'}
        </span>
      </p>
    </>
  );
};
