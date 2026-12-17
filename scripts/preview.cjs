// Deterministic 30 fps capture. This private headless page advances one frame
// at a time. No desktop capture or changes to the host browser are needed.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const {resolve}=require('node:path');
const executablePath=require('./browser.cjs');
const FPS=30,W=1440,H=810;
const u32=(...ns)=>{const b=Buffer.alloc(ns.length*4);ns.forEach((x,i)=>b.writeUInt32BE(x,i*4));return b};
const u16=(...ns)=>{const b=Buffer.alloc(ns.length*2);ns.forEach((x,i)=>b.writeUInt16BE(x,i*2));return b};
const ascii=s=>Buffer.from(s,'ascii'),blank=n=>Buffer.alloc(n);
function box(tag,...parts) {
  return Buffer.concat([u32(8+parts.reduce((n,p)=>n+p.length,0)),ascii(tag),...parts]);
}
// Single track, a single chunk of temporally ordered, length-prefixed AVC.
function mp4({config,keys,frames}) {
  const seq=frames.map(v=>Buffer.from(v,'base64')),n=seq.length;
  const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2avc1mp41'));
  const mdat=box('mdat',...seq);
  const matrix=u32(65536,0,0,0,65536,0,0,0,1073741824);
  const mvhd=box('mvhd',u32(0,0,0,FPS,n,65536),u16(256),blank(10),matrix,blank(24),u32(2));
  const tkhd=box('tkhd',u32(7,0,0,1,0,n),blank(16),matrix,u32(W*65536,H*65536));
  const mdhd=box('mdhd',u32(0,0,0,FPS,n),u16(0x55c4,0));
  const hdlr=box('hdlr',blank(8),ascii('vide'),blank(12),ascii('VideoHandler\0'));
  const vmhd=box('vmhd',u32(1),blank(8));
  const dinf=box('dinf',box('dref',u32(0,1),box('url ',u32(1))));
  const avc1=box('avc1',blank(6),u16(1),blank(16),u16(W,H),u32(0x480000,0x480000,0),u16(1),blank(32),
    u16(24,65535),box('avcC',Buffer.from(config,'base64')));
  const stbl=box('stbl',box('stsd',u32(0,1),avc1),box('stts',u32(0,1,n,1)),box('stss',u32(0,keys.length,...keys)),
    box('stsc',u32(0,1,1,n,1)),box('stsz',u32(0,0,n,...seq.map(v=>v.length))),box('stco',u32(0,1,ftyp.length+8)));
  const mdia=box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl));
  return Buffer.concat([ftyp,mdat,box('moov',mvhd,box('trak',tkhd,mdia))]);
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking','--disable-extensions']});
 try{
   const page=await browser.newPage({viewport:{width:W,height:H},reducedMotion:'no-preference'});
   page.setDefaultTimeout(125000);
   await page.addInitScript(()=>{
     let counter=0;const pending=new Map();
     window.requestAnimationFrame=f=>{pending.set(++counter,f);return counter};
     window.cancelAnimationFrame=id=>pending.delete(id);
     window.consumeFrame=ms=>{const frames=[...pending.values()];pending.clear();for(const f of frames)f(ms)};
   });
   await page.goto(pathToFileURL(resolve('浅海.html')).href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.__shallowSea,null,{polling:100});
   const movie=await page.evaluate(async({width,height,fps})=>{
     const frames=[],keys=[];
     function encode(bytes){
       let s='';
       for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
       return btoa(s);
     }
     let config,failed;
     const encoder=new VideoEncoder({
       output(chunk,meta){
         if(meta?.decoderConfig?.description)config=encode(new Uint8Array(meta.decoderConfig.description));
         const a=new Uint8Array(chunk.byteLength);chunk.copyTo(a);
         if(chunk.type==='key')keys.push(frames.length+1);
         if(chunk.timestamp!==Math.round(frames.length*1e6/fps))failed=Error('Out of sequence samples');
         frames.push(encode(a));
       },
       error:e=>{failed=e}
     });
     encoder.configure({codec:'avc1.420028',width,height,framerate:fps,latencyMode:'realtime',bitrate:11000000,
       avc:{format:'avc'}});
     const sea=window.__shallowSea;
     sea.update({fps});
     const canvas=document.querySelector('#water');
     for(let i=0;i<10*fps;i++){
       if(i===76)sea.point(895,298,true);
       if(i===204)sea.point(476,530,true);
       window.consumeFrame((i+1)*1000/fps);
       if(sea.status().frames!==i+1)throw Error('Scene frame skipped');
       const f=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
       encoder.encode(f,{keyFrame:i%(fps*2)===0});f.close();
       if(encoder.encodeQueueSize>2)await encoder.flush();
       if(failed)throw failed;
     }
     await encoder.flush();encoder.close();
     if(failed)throw failed;
     if(!config||frames.length!==fps*10)throw Error('Incomplete movie');
     return {config,keys,frames};
   },{width:W,height:H,fps:FPS});
   const buffer=mp4(movie);
   fs.writeFileSync('浅海演示.mp4',buffer);
   console.log('Encoded',movie.frames.length,'frames at',FPS,'fps;',buffer.length,'bytes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1;});
