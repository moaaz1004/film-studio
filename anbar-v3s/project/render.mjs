import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(readFileSync(path.join(root,'scenes.json'),'utf8'));
const argv=process.argv.slice(2),chapterArg=argv.indexOf('--chapter');
const chapter=chapterArg<0?null:manifest.chapters.find(c=>c.id===Number(argv[chapterArg+1]));
if(chapterArg>=0&&!chapter)throw new Error('Invalid chapter');
const preview=argv.includes('--preview'),fps=manifest.format.fps,start=chapter?.start??0;
const duration=preview?Math.min(12,chapter?.duration??manifest.format.duration):chapter?.duration??manifest.format.duration;
const frames=Math.ceil(duration*fps-1e-7);
const audio=path.join(root,manifest.format.audio.file);
if(!existsSync(audio))throw Error('Missing narration MP3');
const output=path.join(root,'output',preview?(chapter?'preview-ch'+chapter.id:'preview')+'.mp4':chapter?'ch'+String(chapter.id).padStart(2,'0')+'.mp4':'Anbar_Basma_v3_Synced.mp4');
mkdirSync(path.dirname(output),{recursive:true});
const browser=await chromium.launch({headless:true});
let ff;
try {
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 let pageError;page.on('pageerror',error=>{pageError=error;console.error(error)});
 await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?render=1');
 await page.evaluate(()=>window.ready);
 await page.waitForFunction(()=>typeof window.renderAt==='function');
 const args=['-y','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','pipe:0',...(start>0?['-ss',start.toFixed(6)]:[]),'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','17','-c:a','aac','-b:a','160k','-t',duration.toFixed(6),'-movflags','+faststart',output];
 ff=spawn(process.env.FFMPEG_PATH||'ffmpeg',args,{stdio:['pipe','inherit','inherit']});
 const done=once(ff,'close');let failed;ff.on('error',e=>{failed=e});ff.stdin.on('error',e=>{failed=e});
 for(let i=0;i<frames;i++){
   if(failed||pageError)throw failed||pageError;
   const data=await page.evaluate(t=>{window.renderAt(t);return document.querySelector('canvas').toDataURL('image/jpeg',.94).split(',')[1]},Math.min(start+i/fps,start+duration-.00001));
   if(!ff.stdin.write(Buffer.from(data,'base64')))await Promise.race([once(ff.stdin,'drain'),done.then(()=>{throw Error('FFmpeg closed before render completed');})]);
   if(i%900===0)console.log('Rendered seconds',i/fps,'/',duration);
 }
 ff.stdin.end();const [code]=await done;if(code!==0)throw new Error('ffmpeg exited '+code);
 console.log(output);
} finally {if(ff&&ff.exitCode===null)ff.kill();await browser.close();}
