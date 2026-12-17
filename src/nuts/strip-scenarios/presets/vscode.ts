import { type Preset, styled, titles } from '../../preset.js';
import { h, w } from '../helpers.js';

const VSCODE_CSS = `
.xs-zone, [data-affordance] { background: #2b2b2b; }
.xs-pane { border: 0; background: #181818; color: #ccc; font: 13px 'Segoe WPC', 'Segoe UI', system-ui, sans-serif; }
.xs-pane__title {
  padding: 4px 12px;
  background: none;
  border: 0;
  font: 11px 'Segoe WPC', 'Segoe UI', system-ui, sans-serif;
  text-transform: uppercase;
}
.xs-pane.vsc-editor { background: linear-gradient(#181818 0 23px, #1f1f1f 23px); }
.vsc-editor .xs-pane__title {
  width: fit-content;
  background: #1f1f1f;
  box-shadow: inset 0 1px #0078d4;
  font-size: 13px;
  text-transform: none;
}
.vsc-activity .xs-pane__title { display: none; }
.xs-pane.vsc-activity::after {
  content: '⎘ ⌕ ⑂ ▷ ⊞';
  display: block;
  padding-top: 8px;
  color: #868686;
  font: 22px/48px system-ui, sans-serif;
  text-align: center;
  word-spacing: 48px;
}
`;

export const VSCODE_PRESETS: Preset[] = [
  styled(
    {
      id: 'vscode-every-sidebar',
      source:
        'VS Code with activity bar, primary and secondary sidebars and panel open, at its 400px minimum window width',
      stress: 'fixed sidebars whose floors sum past the container around one fill pane',
      description:
        "Visual Studio Code's window runs left to right: the activity bar (a column of icons that switch views), the primary sidebar with the file Explorer, the editor with the panel (terminal, problems, output) below it, and a secondary sidebar on the right. Users drag the borders between them to resize, and show or hide each sidebar and the panel from the View menu or with keyboard shortcuts. Here every one of them is open while the window is at the narrowest width VS Code allows.",
      viewport: { w: 400, h: 600 },
      mechanics: {
        id: 'vscode',
        strategy: 'strip',
        config: { axis: 'x', resizeMode: 'neighbor', overshoot: 'hide' },
        children: [
          {
            id: 'vs-activity',
            placement: { size: { w: 48 } },
            hints: { minSize: w(48), maxSize: w(48) },
          },
          {
            id: 'vs-sidebar',
            placement: { size: { w: 300 } },
            hints: { minSize: w(170) },
          },
          {
            id: 'vs-center',
            strategy: 'strip',
            lock: { hide: true },
            config: { axis: 'y', resizeMode: 'neighbor', overshoot: 'hide' },
            hints: { minSize: w(220) },
            children: [
              { id: 'vs-editor', hints: { minSize: h(70) }, lock: { hide: true } },
              {
                id: 'vs-panel',
                placement: { size: { h: 250 } },
                hints: { minSize: h(77) },
              },
            ],
          },
          {
            id: 'vs-aux',
            placement: { size: { w: 300 } },
            hints: { minSize: w(170) },
          },
        ],
      },
      data: {
        nodes: titles({
          'vs-activity': 'Activity bar',
          'vs-sidebar': 'Explorer',
          'vs-panel': 'Panel',
          'vs-aux': 'Secondary sidebar',
          'vs-editor': 'Editor',
        }),
      },
    },
    VSCODE_CSS,
    { 'vs-activity': 'vsc-activity', 'vs-editor': 'vsc-editor' },
  ),
  styled(
    {
      id: 'vscode-hinted-sidebars',
      source:
        'VS Code workbench at 1600×900 with sidebars declared by preferred size rather than stored size',
      stress:
        'the first seam drag moves the row from the preferred-size path onto the explicit-size path',
      description:
        'The same Visual Studio Code workbench, with an activity bar, Explorer sidebar, editor and secondary sidebar, on an ordinary 1600×900 screen. A newly opened sidebar takes a default width; once the user drags its border, VS Code remembers that width and uses it from then on.',
      viewport: { w: 1600, h: 900 },
      mechanics: {
        id: 'vscode-hinted',
        strategy: 'strip',
        config: { axis: 'x', fill: true, resizeMode: 'neighbor', overshoot: 'hide' },
        children: [
          {
            id: 'vh-activity',
            hints: { preferredSize: w(48), minSize: w(48), maxSize: w(48) },
          },
          {
            id: 'vh-sidebar',
            hints: { preferredSize: w(300), minSize: w(170) },
          },
          { id: 'vh-editor', hints: { minSize: w(220) }, lock: { hide: true } },
          {
            id: 'vh-aux',
            hints: { preferredSize: w(300), minSize: w(170) },
          },
        ],
      },
      data: {
        nodes: titles({
          'vh-activity': 'Activity bar',
          'vh-sidebar': 'Explorer',
          'vh-aux': 'Secondary sidebar',
          'vh-editor': 'Editor',
        }),
      },
    },
    VSCODE_CSS,
    { 'vh-activity': 'vsc-activity', 'vh-editor': 'vsc-editor' },
  ),
];
