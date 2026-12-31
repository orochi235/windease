import { watchStyleInputs } from '../stylesheet-watch.js';

interface Reader {
  report(topologyChanged: boolean): void;
  trees: ReadonlySet<ShadowRoot>;
  deferred: boolean;
}

const documents = new WeakMap<Document, ReturnType<typeof watchDocument>>();
const EMPTY = new Set<ShadowRoot>();

function watchDocument(document: Document) {
  const readers = new Set<Reader>();
  const pending = new Set<Reader>();
  let request: number | undefined;
  let topology = false;
  const view = document.defaultView;
  const flush = () => {
    request = undefined;
    const changed = topology;
    topology = false;
    const next = [...pending];
    pending.clear();
    for (const reader of next) if (readers.has(reader)) reader.report(changed);
  };
  const watch = watchStyleInputs(
    document,
    (changed) => {
      for (const reader of readers) {
        if (reader.deferred) pending.add(reader);
        else reader.report(changed);
      }
      if (pending.size === 0) return;
      topology ||= changed;
      if (request === undefined) {
        if (view?.requestAnimationFrame) request = view.requestAnimationFrame(flush);
        else flush();
      }
    },
    ({ target, attributeName }) =>
      attributeName !== 'tabindex' || !(target as Element).hasAttribute('data-node'),
  );
  const follow = () => {
    const trees = new Set<ShadowRoot>();
    for (const reader of readers) for (const tree of reader.trees) trees.add(tree);
    watch.follow(trees);
  };
  return {
    readers,
    follow,
    remove(reader: Reader) {
      pending.delete(reader);
      readers.delete(reader);
      if (readers.size > 0) follow();
      else {
        watch.stop();
        if (request !== undefined) view?.cancelAnimationFrame(request);
        documents.delete(document);
      }
    },
  };
}

/** Geometry and visibility share style inputs for the trees they currently draw. */
export function watchFocusStyles(document: Document, report: Reader['report'], deferred = false) {
  let shared = documents.get(document);
  if (!shared) {
    shared = watchDocument(document);
    documents.set(document, shared);
  }
  const reader: Reader = { report, trees: EMPTY, deferred };
  shared.readers.add(reader);
  return {
    follow(trees: ReadonlySet<ShadowRoot>) {
      reader.trees = trees;
      shared.follow();
    },
    stop() {
      shared.remove(reader);
    },
  };
}
