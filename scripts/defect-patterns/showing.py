#!/usr/bin/env python3
"""Count registry defects about whether a pane is showing.

A defect counts when its claim or scenario pairs a pane that is off screen (hidden,
collapsed, unplaced, withheld) with focus, navigation, an announcement, or a drop
target. Keyword match: a rough share, not a classification. Usage: showing.py [--list]
"""
import glob, json, re, sys, collections

AWAY = re.compile(r'\b(hidden|collapsed|unplaced|withheld|filtered|inactive tab|another page|off.?screen|not shown|visib\w+)\b', re.I)
READER = re.compile(r'\b(focus\w*|navigat\w*|successor|succession|announce\w*|tab stop|drop target|hit.?test\w*)\b', re.I)
LIB = re.compile(r'^src/(?!react/stories|nuts)')
SITES = re.compile(r'^src/(showing|focus/|react/focus/|drag-engine/(branch|targets))')

rows = []
for path in glob.glob('.scour/defects/*.jsonl') or glob.glob('.skulkr/defects/*.jsonl'):
    for line in open(path):
        d = json.loads(line)
        if d.get('status') == 'dismissed':
            continue
        if not any(LIB.match(f) for f in d.get('files', [])):
            continue
        text = d['claim'] + ' ' + (d.get('triage') or {}).get('scenario', '')
        rows.append((bool(AWAY.search(text) and READER.search(text)), d))

hits = [d for h, d in rows if h]
sites = [d for d in hits if any(SITES.match(f) for f in d['files'])]
print(f'library defects, not dismissed: {len(rows):5d}')
print(f'whether a pane is showing:      {len(hits):5d}  {100 * len(hits) / len(rows):4.1f}%')
print(f'  in the files that answer it:  {len(sites):5d}')
for k, n in collections.Counter(d['files'][0] for d in hits).most_common(12):
    print(f'  {n:4d}  {k}')
if '--list' in sys.argv:
    for d in hits:
        print(d['id'], d['status'], d['where'][:60], '|', d['claim'][:110])
