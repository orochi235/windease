#!/bin/sh
# Benchmarks the store before transactions and now, alternating, on one machine.
set -e
now=$(git rev-parse HEAD)
bench="npx vitest bench --run --project node\ (bench) src/store.bench.ts"
cp src/store.bench.ts /tmp/windease-bench.ts
trap 'git checkout -q "$now" -- src' EXIT
for i in 1 2 3; do
  git checkout -q 8c3f18fc -- src; cp /tmp/windease-bench.ts src/store.bench.ts
  echo "== before"; eval "$bench" 2>&1 | grep '^median' || true
  git checkout -q "$now" -- src
  echo "== now"; eval "$bench" 2>&1 | grep '^median' || true
done
