import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(readFileSync(path.join(root,'scenes.json'),'utf8'));
const argv=process.argv.slice(2),chapterArg=argv.indexOf('--chapter');
const chapter=chapterArg<0?null:manifest.chapters.find(c=>c.id===Number(argv[chapterArg+1]));
if(chapterArg>=0&&!chapter)throw new Error('Invalid chapter');
const preview=argv.includes('--preview'),fps=30,start=chapter?.start??0;
const duration=preview?Math.min(12,chapter?.duration??manifest.format.duration):chapter?.duration??manifest.format.duration;
const output=path.join(root,'output',preview?'preview.mp4':chapter?'ch'+String(chapter.id).padStart(2,'0')+'.mp4':'Anbar_Basma_v3.mp4');
mkdirSync(path.dirname(output),{recursive:true});
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',error=>{console.error(error);process.exitCode=1});
 await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?render=1');
 await page.evaluate(()=>window.ready);
 await page.waitForFunction(()=>typeof window.renderAt==='function');
 const ff=spawn('ffmpeg',['-y','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart',output],{stdio:['pipe','inherit','inherit']});
 const done=once(ff,'close');let failed;
 ff.stdin.on('error',e=>{failed=e});
 for(let i=0;i<Math.round(duration*fps);i++){
   if(failed)throw failed;
   const data=await page.evaluate(t=>{window.renderAt(t);return document.querySelector('canvas').toDataURL('image/jpeg',.94).split(',')[1]},start+i/fps);
   if(!ff.stdin.write(Buffer.from(data,'base64')))await once(ff.stdin,'drain');
   if(i%900===0)console.log('Rendered seconds',i/fps,'/',duration);
 }
 ff.stdin.end();const [code]=await done;if(code!==0)throw new Error('ffmpeg exited '+code);
 console.log(output);
} finally {await browser.close()}
