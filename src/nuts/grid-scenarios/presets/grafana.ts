import { type Preset, styled, titles } from '../../preset.js';
import { at, tile } from './nodes.js';

/** A Grafana panel from its `gridPos`: `x, y` its cell, `w × h` its span. */
const panel = (id: string, x: number, y: number, w: number, h: number, title: string) =>
  at(tile(id, w, h, title), x, y);
const rowTitle = (id: string, y: number, title: string) => ({
  ...panel(id, 0, y, 24, 1, title),
  lock: { resize: true },
});

const GRAFANA_CSS = `
& { background: #111217; border-radius: 0; }
.xg-tile {
  padding: 6px 8px;
  border: 1px solid rgb(204 204 220 / 12%);
  border-radius: 2px;
  background: linear-gradient(#73bf6940, #73bf6900) bottom / 100% 45% no-repeat, #181b1f;
  color: #ccccdc;
  font: 500 12px Inter, system-ui, sans-serif;
}
.xg-tile.gf-row {
  justify-content: center;
  border: 0;
  background: none;
  font-size: 14px;
}
.xg-tile.gf-row .xg-tile__span { display: none; }
`;

export const GRAFANA_PRESETS: Preset[] = [
  styled(
    {
      id: 'grafana-node-exporter',
      source: 'Grafana "Node Exporter Full" dashboard (24-column gridPos, 30px row unit)',
      stress:
        'panels at their gridPos x/y with w/h spans in a 24-column grid of 30px rows, full-width row headers, a panel at the right edge, and a w:30 panel wider than the grid',
      description:
        'Grafana dashboards arrange monitoring panels (graphs, gauges, single numbers) on a grid 24 columns wide. "Node Exporter Full" is a widely used community dashboard for a Linux server\'s CPU, memory, disk and network, with its panels grouped under full-width row headers. Users drag a panel by its title to move it and drag its corner to resize it, and the panels below move down to make room.',
      viewport: { w: 1440, h: 900 },
      mechanics: {
        id: 'dashboard',
        kind: 'group',
        strategy: 'grid',
        // Panels float up into free rows, and a growing one pushes the ones below down.
        config: {
          cols: 24,
          gap: 8,
          padding: 8,
          cell: { h: 30 },
          overflowMode: 'scroll',
          resizable: true,
          compact: 'up',
          // A dragged panel keeps the column it is dropped in; compact floats it up.
          drop: { cell: 'displace', fit: 'refuse' },
          // Grafana moves a panel by its title bar.
          reorder: 'handle',
        },
      },
      data: {
        nodes: titles({ dashboard: 'Node Exporter Full' }),
        children: {
          dashboard: [
            rowTitle('row-quick', 0, 'Quick CPU / Mem / Disk'),
            panel('pressure', 0, 1, 3, 4, 'Pressure'),
            panel('cpu-busy', 3, 1, 3, 4, 'CPU Busy'),
            panel('sys-load', 6, 1, 3, 4, 'Sys Load'),
            panel('ram-used', 9, 1, 3, 4, 'RAM Used'),
            panel('swap-used', 12, 1, 3, 4, 'SWAP Used'),
            panel('root-fs', 15, 1, 3, 4, 'Root FS Used'),
            panel('cpu-cores', 18, 1, 2, 2, 'CPU Cores'),
            panel('uptime', 20, 1, 4, 2, 'Uptime'),
            panel('rootfs-total', 18, 3, 2, 2, 'RootFS Total'),
            panel('ram-total', 20, 3, 2, 2, 'RAM Total'),
            panel('swap-total', 22, 3, 2, 2, 'SWAP Total'),
            rowTitle('row-basic', 5, 'Basic CPU / Mem / Net / Disk'),
            panel('cpu-basic', 0, 6, 12, 7, 'CPU Basic'),
            panel('mem-basic', 12, 6, 12, 7, 'Memory Basic'),
            panel('net-basic', 0, 13, 12, 7, 'Network Traffic Basic'),
            panel('disk-basic', 12, 13, 8, 7, 'Disk Space Used Basic'),
            panel('edge-panel', 20, 13, 4, 7, 'Right-edge panel'),
            panel('imported-w30', 0, 20, 30, 3, 'Imported panel with w: 30'),
          ],
        },
      },
    },
    GRAFANA_CSS,
    { 'row-quick': 'gf-row', 'row-basic': 'gf-row' },
  ),
];
