import sharp from 'sharp';
import { extractPalette } from '@karakeep/shared/swipe/palette';

/** Decode only the first frame, normalize orientation and sample a bounded raster. */
export async function paletteFromImage(image: Buffer) {
  const {data, info} = await sharp(image, {limitInputPixels: 50_000_000, animated: false})
    .rotate().resize({width:128,height:128,fit:'inside',withoutEnlargement:true})
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if (info.channels !== 4) throw new Error('Unexpected image channel count');
  return extractPalette(data);
}
