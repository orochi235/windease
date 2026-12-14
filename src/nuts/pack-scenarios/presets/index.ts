import type { Preset } from '../../preset.js';
import { kenneySpriteSheet, stbStripAmongTiles, texturePackerPow2 } from './atlases.js';
import { isoPallets, vanLoad } from './cargo.js';
import { googleKeep, pinterestFeed, unsplashGrid } from './feeds.js';
import { asciiGlyphBoxes, cjkGlyphAtlas, sdfGlyphAtlas } from './glyphs.js';
import { flickrJustified, googlePhotos } from './justified.js';
import { explorerAt125, newspaperMobile } from './pages.js';

/** Real software, one preset per layout. */
export const PRESETS: Preset[] = [
  texturePackerPow2(),
  stbStripAmongTiles(),
  kenneySpriteSheet(),
  sdfGlyphAtlas(),
  cjkGlyphAtlas(),
  pinterestFeed(),
  unsplashGrid(),
  googleKeep(),
  newspaperMobile(),
  flickrJustified(),
  googlePhotos(),
  ...isoPallets(),
  vanLoad(),
  explorerAt125(),
];

export { asciiGlyphBoxes };
