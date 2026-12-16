// Local operator-only CLI invoked through docker exec. Not exposed via HTTP.
import 'dotenv/config';
import sharp from 'sharp';
import {readAsset,loadAllPlugins,pendingSourceResearch,claimSourceResearch,currentSourceResearch,finishSourceResearch,observeAllowance} from '@karakeep/shared-server';
import {getSearchClient} from '@karakeep/shared/search';
import {db} from '@karakeep/db';
import {bookmarks,bookmarkAssets,swipeImageIntelligence,swipeImagePalettes} from '@karakeep/db/schema';
import {PALETTE_VERSION} from '@karakeep/shared/swipe/palette';
import {saveImagePalette} from '../workers/assetPreprocessing/imagePalette';
import {libraryInventory,automaticRequestAllowed} from '../workers/swipe/libraryInventory';
import {and,eq} from 'drizzle-orm';
import {parseIntelligence} from '@karakeep/shared/swipe/intelligence';
import {runIndex} from '../workers/searchWorker';
import {claimImage,enqueueRecentImage,finishImage,retryImage,intelligenceStatus} from '../workers/swipe/intelligenceStore';
async function stdinJson(){
  process.stdin.setEncoding('utf8');
  let s=''; for await(const chunk of process.stdin){s+=chunk;if(s.length>40000)throw new Error('Input too large');}
  return JSON.parse(s);
}
async function main(){
  const [cmd,arg,outcome]=process.argv.slice(2);
  let result:unknown;
  switch(cmd){
    case 'source-pending':result=pendingSourceResearch(db);break;
    case 'source-claim':result=claimSourceResearch(db);break;
    case 'source-current':result=currentSourceResearch(db,arg);break;
    case 'source-finish':{
      if(outcome!=='success'&&outcome!=='uncertain')throw new Error('Invalid source outcome');
      result=finishSourceResearch(db,arg,outcome,await stdinJson());break;
    }
    case 'status':result=intelligenceStatus();break;
    case 'inventory':result=libraryInventory();break;
    case 'quota-observe':result=observeAllowance(db,await stdinJson());break;
    case 'automatic-allowed':result=automaticRequestAllowed(arg);break;
    case 'palette-one': {
      if (!arg) throw new Error('Bookmark ID required');
      const row=db.select({userId:bookmarks.userId,assetId:bookmarkAssets.assetId}).from(bookmarks)
        .innerJoin(bookmarkAssets,eq(bookmarkAssets.id,bookmarks.id))
        .where(and(eq(bookmarks.id,arg),eq(bookmarkAssets.assetType,'image'))).get();
      if(!row){result='skipped';break;}
      const current=()=>db.select().from(swipeImagePalettes).where(and(eq(swipeImagePalettes.bookmarkId,arg),eq(swipeImagePalettes.assetId,row.assetId),eq(swipeImagePalettes.algorithmVersion,PALETTE_VERSION))).get();
      if(current()){result='ready';break;}
      await loadAllPlugins();
      const {asset}=await readAsset({userId:row.userId,assetId:row.assetId});
      if(!asset)throw new Error('Asset missing');
      await saveImagePalette(arg,row.assetId,asset,AbortSignal.timeout(45000));
      result=current()?'saved':'skipped';break;
    }
    case 'reindex': {
      if (!arg) throw new Error('Bookmark ID required');
      await loadAllPlugins();
      const client=await getSearchClient();
      if (!client) throw new Error('Search not configured');
      await runIndex(client,arg,false);
      const current=db.select({userId:bookmarks.userId,analysis:swipeImageIntelligence.result}).from(bookmarks)
        .innerJoin(bookmarkAssets,eq(bookmarkAssets.id,bookmarks.id))
        .innerJoin(swipeImageIntelligence,and(eq(swipeImageIntelligence.bookmarkId,bookmarks.id),eq(swipeImageIntelligence.assetId,bookmarkAssets.assetId)))
        .where(and(eq(bookmarks.id,arg),eq(bookmarkAssets.assetType,'image'),eq(swipeImageIntelligence.status,'success'))).get();
      if(current?.analysis){
        const keyword=parseIntelligence(current.analysis).keywords[0];
        if(keyword){
          const found=await client.search({userId:current.userId,query:keyword,filter:[{type:'eq',field:'id',value:arg}],limit:1});
          if(!found.hits.some(hit=>hit.id===arg))throw new Error('Search verification failed');
        }
      }
      result=true;break;
    }
    case 'enqueue-recent':result=enqueueRecentImage();break;
    case 'retry':result=retryImage(arg);break;
    case 'finish':{
      if(outcome!=='success'&&outcome!=='failure'&&outcome!=='uncertain'&&outcome!=='pending')throw new Error('Invalid outcome');
      result=finishImage(arg,outcome,await stdinJson());break;
    }
    case 'claim':{
      const job=claimImage(arg==='automatic');
      if(!job){result=null;break;}
      try{
        const {asset}=await readAsset({userId:job.userId,assetId:job.assetId});
        if(!asset)throw new Error('Asset missing');
        const image=await sharp(asset,{limitInputPixels:50_000_000,animated:false}).rotate().resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).flatten({background:'#FFFFFF'}).jpeg({quality:85}).toBuffer();
        result={bookmarkId:job.bookmarkId,requestId:job.requestId,image:image.toString('base64')};
      }catch{
        finishImage(job.requestId,'failure','Image decoding failed');
        throw new Error('Image decoding failed');
      }
      break;
    }
    default:throw new Error('Unknown command');
  }
  // Explicit marker isolates JSON from framework logs.
  await new Promise<void>((resolve,reject)=>process.stdout.write('SWIPE_RESULT '+JSON.stringify(result)+'\n', error=>error?reject(error):resolve()));
}
main().then(()=>process.exit(0),()=>{console.error('Swipe intelligence command failed');process.exit(1);});
