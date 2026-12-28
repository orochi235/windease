import { type Preset, type PresetNode, styled } from '../../preset.js';
import { h } from '../helpers.js';

const ACME_TAG = 18;
/** An acme window at the height the user last left it. */
const acmeWindow = (id: string, size: number, extra: Partial<PresetNode> = {}): PresetNode => ({
  id,
  placement: { size: { h: size } },
  meta: { title: id },
  ...extra,
});

const ACME_CSS = `
.xs-zone { background: #fff; }
[data-affordance] { background: #8888cc; }
/* Dividers beside a one-pixel window sit 2px apart. Center a 2px grab band
   clear of the layout boxes and let the hit element paint its focus outline. */
[data-affordance-hit^="resize-y-"] { pointer-events: none; }
[data-affordance-hit^="resize-y-"]::before {
  content: '';
  position: absolute;
  inset: 50% 0 auto 22px;
  height: 2px;
  transform: translateY(-50%);
  pointer-events: auto;
}
.xs-pane {
  border: 0;
  background: #ffffea;
  box-shadow: inset 12px 0 #99994c;
  color: #000;
  font: 12px 'Lucida Grande', 'Lucida Sans Unicode', 'Go', sans-serif;
}
.xs-pane__title { padding-block: 0; line-height: 17px; background: #eaffff; border-bottom: 1px solid #8888cc; font-weight: normal; }
.xs-pane__title::before {
  content: '';
  display: inline-block;
  width: 9px;
  height: 9px;
  /* At the top of the tag, where a window one pixel tall still shows it. */
  vertical-align: top;
  margin-right: 6px;
  background: #8888cc;
}
`;

export const ACME_PRESETS: Preset[] = [
  styled(
    {
      id: 'acme-column',
      source:
        'Plan 9 acme: one column with a maximized window and the rest shrunk to their tag line',
      stress:
        'explicit sizes that squeeze, tag-line floors, slivers stated below the floor, and a pinned window',
      description:
        "Plan 9's acme text editor divides the screen into columns, each holding a vertical stack of windows; every window has a one-line tag, showing its file name and commands, above its text. Clicking the small layout box at the left of a tag grows that window, and acme shrinks the others in the column, down to just their tag lines, to make room. Dragging the same box moves a window elsewhere in its column or to another column.",
      viewport: { w: 683, h: 768 },
      mechanics: {
        id: 'acme',
        strategy: 'strip',
        config: { axis: 'y', gap: 1, resizeMode: 'neighbor', reorder: 'handle' },
        item: { hints: { minSize: h(ACME_TAG) } },
      },
      data: {
        children: {
          acme: [
            acmeWindow('/usr/glenda/', ACME_TAG),
            acmeWindow('mkfile', ACME_TAG),
            acmeWindow('dat.h', 2),
            acmeWindow('fns.h', 2),
            acmeWindow('main.c', 700, { placement: { size: { h: 700 }, pinned: 4 } }),
            acmeWindow('util.c', ACME_TAG),
            acmeWindow('+Errors', 1),
            acmeWindow('guide', ACME_TAG),
            acmeWindow('win', 3),
            acmeWindow('mail', ACME_TAG),
          ],
        },
      },
    },
    ACME_CSS,
  ),
];
