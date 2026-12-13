import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { paletteFromImage } from './paletteFromImage';

describe('Swipe palette image decoder',()=>{
  it('extracts an opaque PNG without a cloud provider',async()=>{
    const image=await sharp({create:{width:200,height:200,channels:3,background:'#77A56A'}}).png().toBuffer();
    expect(await paletteFromImage(image)).toEqual([{hex:'#77A56A',proportion:1}]);
  });
  it('ignores transparent PNG background',async()=>{
    const raw=Buffer.from([0,0,0,0,255,0,0,255]);
    const image=await sharp(raw,{raw:{width:2,height:1,channels:4}}).png().toBuffer();
    expect(await paletteFromImage(image)).toEqual([{hex:'#FF0000',proportion:1}]);
  });
  it('rejects corrupt input',async()=>{
    await expect(paletteFromImage(Buffer.from('not an image'))).rejects.toThrow();
  });
});
