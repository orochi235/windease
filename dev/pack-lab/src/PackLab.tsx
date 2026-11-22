import { icons as coreIcons } from '@weasel-js/core/icons';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { Lab, type StorageAdapter } from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';
import { icons as uiIcons } from '@weasel-js/ui/icons';
import { compare } from './instruments/compare.js';
import { matrix } from './instruments/matrix.js';
import { single } from './instruments/single.js';
import './lab.css';

const ICONS = [coreIcons, uiIcons];

export function PackLab({
  storage,
  storageKey,
}: {
  storage?: StorageAdapter;
  storageKey?: string;
}) {
  return (
    <IconRegistryProvider icons={ICONS}>
      <Lab
        instruments={[single, compare, matrix]}
        opening={['Compare']}
        title="Pack lab"
        {...(storage === undefined ? {} : { storage })}
        {...(storageKey === undefined ? {} : { storageKey })}
      />
    </IconRegistryProvider>
  );
}
