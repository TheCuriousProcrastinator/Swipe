import { describe, expect, it } from 'vitest';
import { colorDistance, extractPalette, matchColors, paletteDistance } from './palette';
const red='#FF0000', blue='#0000FF', green='#00FF00';
const palette=[{hex:red,proportion:.75},{hex:blue,proportion:.25}];
const pixels=(...colors:number[][])=>new Uint8Array(colors.flat());
describe('Swipe local palette',()=>{
  it('preserves exact solid colors',()=>expect(extractPalette(pixels([255,0,0,255],[255,0,0,255]))).toEqual([{hex:red,proportion:1}]));
  it('preserves relative proportions and ordering',()=>expect(extractPalette(pixels([255,0,0,255],[255,0,0,255],[255,0,0,255],[0,0,255,255]))).toEqual(palette));
  it('does not turn transparent pixels into black swatches',()=>expect(extractPalette(pixels([0,0,0,0],[255,0,0,255]))).toEqual([{hex:red,proportion:1}]));
  it('handles fully transparent images',()=>expect(extractPalette(pixels([0,0,0,0]))).toEqual([]));
  it('weights partial alpha',()=>expect(extractPalette(pixels([255,0,0,255],[0,0,255,128]))[0].proportion).toBeCloseTo(255/383));
  it('returns at most five swatches with normalized proportions',()=>{
    const data=pixels([255,0,0,255],[0,255,0,255],[0,0,255,255],[255,255,0,255],[0,255,255,255],[255,0,255,255],[0,0,0,255],[255,255,255,255]);
    const result=extractPalette(data);
    expect(result.length).toBeLessThanOrEqual(5);
    expect(result.reduce((s,c)=>s+c.proportion,0)).toBeCloseTo(1,10);
    expect(extractPalette(data)).toEqual(result);
  });
  it('rejects invalid pixel buffers',()=>expect(()=>extractPalette(new Uint8Array(3))).toThrow());
  it('uses perceptual distance rather than hex equality',()=>{
    expect(colorDistance(red,'#FC0505')).toBeLessThan(colorDistance(red,blue));
    expect(matchColors(palette,['#FC0505'],'any')).not.toBeNull();
  });
  it('supports ANY and ALL filters',()=>{
    expect(matchColors(palette,[red,green],'any')).not.toBeNull();
    expect(matchColors(palette,[red,green],'all')).toBeNull();
    expect(matchColors(palette,[red,blue],'all')).not.toBeNull();
  });
  it('does not count one swatch twice for ALL',()=>expect(matchColors([{hex:red,proportion:1}],[red,'#FF1010'],'all')).toBeNull());
  it('ignores tiny accent colors for individual filters',()=>expect(matchColors([{hex:green,proportion:.01},{hex:blue,proportion:.99}],[green],'any')).toBeNull());
  it('ranks matching proportions above reversed proportions',()=>{
    expect(paletteDistance(palette,palette)).toBe(0);
    expect(paletteDistance(palette,[{hex:red,proportion:.25},{hex:blue,proportion:.75}])).toBeGreaterThan(.1);
    expect(paletteDistance(palette,[])).toBeNull();
  });
  it('rejects malformed color filters',()=>expect(()=>matchColors(palette,['red'],'any')).toThrow());
});
