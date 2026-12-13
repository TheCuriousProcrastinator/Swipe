import {describe,it,expect} from 'vitest';
import {imageSearchContent} from './searchContent';
const analysis={description:'A poster',keywords:['dark humor','product demo'],creative_insight:'Reframes a problem',visible_text:'Hello world'};
describe('Swipe search enrichment',()=>{
  it('preserves original indexed text and adds all AI fields',()=>expect(imageSearchContent('Original OCR',analysis)).toBe('Original OCR\nA poster\ndark humor\nproduct demo\nReframes a problem\nHello world'));
  it('preserves ordinary search without metadata',()=>expect(imageSearchContent('existing',null)).toBe('existing'));
  it('handles missing asset text',()=>expect(imageSearchContent(null,analysis)).toContain('dark humor'));
  it('does not index unapproved properties as tags or text',()=>expect(imageSearchContent('',{...analysis,tags:['private-tag']})).not.toContain('private-tag'));
  it('does not break indexing for malformed historical metadata',()=>expect(imageSearchContent('original',{keywords:['x']})).toBe('original'));
  it('reflects edited keywords without retaining deleted ones',()=>expect(imageSearchContent(null,{...analysis,keywords:['new keyword']})).not.toContain('dark humor'));
});
