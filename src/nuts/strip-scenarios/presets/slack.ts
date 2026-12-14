import { type Preset, styled, titles } from '../../preset.js';
import { w } from '../helpers.js';

const SLACK_CSS = `
.xs-zone { background: #3f0e40; }
[data-affordance] { background: rgb(0 0 0 / 15%); }
.xs-pane { border: 0; background: #fff; color: #1d1c1d; font: 15px Lato, 'Helvetica Neue', sans-serif; }
.xs-pane__title { padding: 12px 16px; background: none; border-bottom: 1px solid #ddd; font-weight: 900; }
.xs-pane.sl-nav { background: #3f0e40; color: #fff; }
.xs-pane.sl-rail { background: #350d36; }
.sl-nav .xs-pane__title { border-color: rgb(255 255 255 / 15%); }
`;

export const SLACK_PRESETS: Preset[] = [
  styled(
    {
      id: 'slack-thread-open',
      source:
        'Slack desktop at 1100px with a thread open beside the channel (400px and 380px minimums)',
      stress:
        'two fill panes with different floors, where an equal share falls under the larger one',
      description:
        "Slack's desktop app shows a narrow rail of workspace icons at the far left, a sidebar listing channels and direct messages, and the selected channel's messages. Opening a thread from a message adds a thread pane to the right of the channel, so the channel and the thread share the space beside the sidebar.",
      viewport: { w: 1100, h: 800 },
      mechanics: {
        id: 'slack',
        strategy: 'strip',
        config: { axis: 'x', resizeMode: 'neighbor' },
        children: [
          { id: 'sl-rail', placement: { size: { w: 70 } } },
          { id: 'sl-sidebar', placement: { size: { w: 260 } } },
          { id: 'sl-channel', hints: { minSize: w(400) } },
          { id: 'sl-thread', hints: { minSize: w(380) } },
        ],
      },
      data: {
        nodes: titles({
          'sl-rail': 'Workspaces',
          'sl-sidebar': 'Channels',
          'sl-channel': '#general',
          'sl-thread': 'Thread',
        }),
      },
    },
    SLACK_CSS,
    { 'sl-rail': 'sl-nav sl-rail', 'sl-sidebar': 'sl-nav' },
  ),
];
