#!/bin/sh
# Benchmarks the store before transactions and now, alternating, on one machine.
now=$(git rev-parse HEAD)
bench() { npx vitest bench --run --project 'node (bench)' src/store.bench.ts 2>&1 | grep -oE 'median .*|Error.*' | tr '\n' ' '; echo; }
cp src/store.bench.ts /tmp/windease-bench.ts
trap 'git checkout -q "$now" -- src' EXIT
for i in 1 2 3; do
  git checkout -q 8c3f18fc -- src; cp /tmp/windease-bench.ts src/store.bench.ts
  printf 'before '; bench
  git checkout -q "$now" -- src
  printf 'now    '; bench
done
