import {describe,it,expect,beforeEach,vi} from 'vitest';
import {sql} from 'drizzle-orm';
vi.mock('@karakeep/db',async()=>{
  const {default:Database}=await import('better-sqlite3');
  const {drizzle}=await import('drizzle-orm/better-sqlite3');
  const schema=await import('@karakeep/db/schema');
  const mem=new Database(':memory:');
  mem.exec(`CREATE TABLE user (id TEXT PRIMARY KEY,swipeAutoImageAnalysis INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE bookmarks (id TEXT PRIMARY KEY,userId TEXT,archived INTEGER,lastSavedAt INTEGER);
    CREATE TABLE bookmarkAssets (id TEXT PRIMARY KEY,assetType TEXT,assetId TEXT,content TEXT,metadata TEXT,fileName TEXT,sourceUrl TEXT);
    CREATE TABLE swipeImageIntelligence (bookmarkId TEXT PRIMARY KEY,assetId TEXT,model TEXT,promptVersion INTEGER,status TEXT,requestId TEXT,result TEXT,error TEXT,updatedAt INTEGER,manualRequested INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE swipeImagePalettes (bookmarkId TEXT PRIMARY KEY,assetId TEXT,algorithmVersion INTEGER,colors TEXT);`);
  return {db:drizzle(mem,{schema})};
});
import {db} from '@karakeep/db';
import {libraryInventory,automaticRequestAllowed} from './libraryInventory';
import {claimImage,enqueueImageIntelligence,enqueueRecentImage,finishImage,retryImage,intelligenceStatus} from './intelligenceStore';
const result={description:'Poster',keywords:['Typography'],creative_insight:'',visible_text:''};
beforeEach(()=>{
  db.run(sql`DELETE FROM swipeImagePalettes`);db.run(sql`DELETE FROM swipeImageIntelligence`);db.run(sql`DELETE FROM bookmarkAssets`);db.run(sql`DELETE FROM bookmarks`);
  db.run(sql`DELETE FROM user`);db.run(sql`INSERT INTO user (id) VALUES ('u')`);
  db.run(sql`INSERT INTO bookmarks VALUES ('b','u',0,100)`);
  db.run(sql`INSERT INTO bookmarkAssets (id,assetType,assetId) VALUES ('b','image','a')`);
});
describe('library inventory',()=>{
  it('requires current owner opt-in and exact current running request',()=>{
    expect(libraryInventory().automaticEnabled).toBe(false);
    enqueueRecentImage();const j=claimImage()!;
    expect(automaticRequestAllowed(j.requestId)).toBe(false);
    db.run(sql`UPDATE user SET swipeAutoImageAnalysis=1 WHERE id='u'`);
    expect(libraryInventory().automaticEnabled).toBe(true);
    expect(automaticRequestAllowed(j.requestId)).toBe(true);
    expect(automaticRequestAllowed('different')).toBe(false);
    db.run(sql`UPDATE user SET swipeAutoImageAnalysis=0 WHERE id='u'`);
    expect(automaticRequestAllowed(j.requestId)).toBe(false);
    db.run(sql`UPDATE user SET swipeAutoImageAnalysis=1 WHERE id='u'`);
    db.run(sql`UPDATE bookmarkAssets SET assetId='replacement' WHERE id='b'`);
    expect(automaticRequestAllowed(j.requestId)).toBe(false);
  });
  it('counts only current asset and algorithm metadata',()=>{
    expect(libraryInventory()).toMatchObject({images:1,palettesReady:0,missingPalettes:['b'],activeEligible:1,activeOwners:1});
    db.run(sql`INSERT INTO swipeImagePalettes VALUES ('b','a',1,'[]')`);
    enqueueImageIntelligence('b','a');const j=claimImage()!;finishImage(j.requestId,'success',result);
    expect(libraryInventory()).toMatchObject({palettesReady:1,activeAnalyzed:1,activeEligible:0});
    db.run(sql`UPDATE bookmarkAssets SET assetId='new' WHERE id='b'`);
    expect(libraryInventory()).toMatchObject({palettesReady:0,activeAnalyzed:0,activeEligible:1});
  });
  it('includes archived images in palette work but excludes them from cloud work',()=>{
    db.run(sql`UPDATE bookmarks SET archived=1`);
    expect(libraryInventory()).toMatchObject({images:1,archived:1,missingPalettes:['b'],activeEligible:0,activeOwners:0});
  });
  it('counts active owners and interrupted jobs separately',()=>{
    enqueueImageIntelligence('b','a');claimImage();
    db.run(sql`INSERT INTO bookmarks VALUES ('c','v',0,101)`);
    db.run(sql`INSERT INTO bookmarkAssets (id,assetType,assetId) VALUES ('c','image','a2')`);
    expect(libraryInventory()).toMatchObject({activeOwners:2,activeRunning:1,activeEligible:1});
  });
});
describe('durable Swipe image intelligence queue',()=>{
  it('claims only explicit requests while automatic analysis is off',()=>{
    enqueueRecentImage();expect(claimImage(true)).toBeNull();
    db.run(sql`UPDATE swipeImageIntelligence SET manualRequested=1 WHERE bookmarkId='b'`);
    expect(libraryInventory().manualEligible).toBe(1);
    const j=claimImage(true)!;expect(j.bookmarkId).toBe('b');expect(automaticRequestAllowed(j.requestId)).toBe(true);
    expect(finishImage(j.requestId,'pending',null)).toBe(true);
    expect(libraryInventory().manualEligible).toBe(1);
    const retry=claimImage(true)!;expect(finishImage(retry.requestId,'success',result)).toBe(true);
    expect(libraryInventory().manualEligible).toBe(0);expect(claimImage(true)).toBeNull();
  });
  it('claims a revision only once and stores success',()=>{
    expect(enqueueImageIntelligence('b','a')).toBe(true); expect(enqueueImageIntelligence('b','a')).toBe(false);
    const j=claimImage()!;expect(j.bookmarkId).toBe('b');expect(claimImage()).toBeNull();
    expect(finishImage(j.requestId,'success',result)).toBe(true);expect(enqueueImageIntelligence('b','a')).toBe(false);
    expect(intelligenceStatus()[0].status).toBe('success');expect(retryImage('b')).toBe(false);
  });
  it('requires explicit retry after interruption',()=>{
    enqueueRecentImage();const j=claimImage()!;expect(finishImage(j.requestId,'uncertain','interrupted')).toBe(true);
    expect(claimImage()).toBeNull();expect(retryImage('b')).toBe(true);expect(claimImage()!.requestId).not.toBe(j.requestId);
    expect(finishImage(j.requestId,'success',result)).toBe(false);
  });
  it('rejects a stale result after replacement',()=>{
    enqueueRecentImage();const j=claimImage()!;db.run(sql`UPDATE bookmarkAssets SET assetId='new' WHERE id='b'`);
    expect(finishImage(j.requestId,'success',result)).toBe(false);expect(enqueueImageIntelligence('b','new')).toBe(true);
    expect(claimImage()!.assetId).toBe('new');
  });
  it('does not process archived or non-image assets',()=>{
    db.run(sql`UPDATE bookmarks SET archived=1`);expect(enqueueRecentImage()).toBeNull();enqueueImageIntelligence('b','a');expect(claimImage()).toBeNull();
    db.run(sql`UPDATE bookmarkAssets SET assetType='pdf'`);expect(enqueueImageIntelligence('b','a')).toBe(false);
  });
  it('can safely return an undispatched claim to pending',()=>{
    enqueueRecentImage();const j=claimImage()!;expect(finishImage(j.requestId,'pending',null)).toBe(true);expect(claimImage()!.requestId).not.toBe(j.requestId);
  });
});
