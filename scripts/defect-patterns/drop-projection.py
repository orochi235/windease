#!/usr/bin/env python3
"""Count registry defects where a drop's prediction disagrees with its commit.

A defect counts when its claim or scenario names a prediction (preview, admission,
accept, hover, projection, offer) and also a drop-shaped operation or its outcome.
Keyword match: a rough share, not a classification. Usage: drop-projection.py [--list]
"""
import glob, json, re, sys, collections

PREDICT = re.compile(r'\b(preview|admission|admit|accept|canAccept|hover|projection|project(s|ed)?|offer|prospective|dry)\b', re.I)
DROP = re.compile(r'\b(drop|drag|tear|wrap|split|stack|float|dock|departure|prune|promot|land|commit|succession|successor)\w*', re.I)
LIB = re.compile(r'^src/(?!react/stories|nuts)')

rows = []
for path in glob.glob('.scour/defects/*.jsonl') or glob.glob('.skulkr/defects/*.jsonl'):
    for line in open(path):
        d = json.loads(line)
        if d.get('status') == 'dismissed':
            continue
        if not any(LIB.match(f) for f in d.get('files', [])):
            continue
        text = d['claim'] + ' ' + (d.get('triage') or {}).get('scenario', '')
        hit = bool(PREDICT.search(text) and DROP.search(text))
        rows.append((hit, d))

hits = [d for h, d in rows if h]
print(f'library defects, not dismissed: {len(rows):5d}')
print(f'prediction vs commit (keyword): {len(hits):5d}  {100 * len(hits) / len(rows):4.1f}%')
by = collections.Counter(d['files'][0].split('/')[1] if '/' in d['files'][0] else d['files'][0] for d in hits)
for k, n in by.most_common(12):
    print(f'  {n:4d}  {k}')
if '--list' in sys.argv:
    for d in hits:
        print(d['id'], d['status'], d['where'][:60], '|', d['claim'][:110])
