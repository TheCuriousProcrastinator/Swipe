import {describe,it,expect} from 'vitest';
import {parseIntelligence} from './intelligence';
const valid={description:'A poster',keywords:['Dark Humor',' dark   humor ','Poster'],creative_insight:'',visible_text:'Hello'};
describe('Swipe intelligence metadata',()=>{
  it('normalizes and deduplicates keywords',()=>expect(parseIntelligence(valid).keywords).toEqual(['dark humor','poster']));
  it('ignores unapproved fields including tags',()=>expect(parseIntelligence({...valid,tags:['unwanted']})).not.toHaveProperty('tags'));
  it('allows ordinary photos with no inferred intent',()=>expect(parseIntelligence({...valid,keywords:[]}).creative_insight).toBe(''));
  it('rejects excessive keywords',()=>expect(()=>parseIntelligence({...valid,keywords:Array(16).fill('x')})).toThrow());
  it('rejects malformed values',()=>expect(()=>parseIntelligence({...valid,visible_text:42})).toThrow());
  it('rejects empty descriptions',()=>expect(()=>parseIntelligence({...valid,description:' '})).toThrow());
});
