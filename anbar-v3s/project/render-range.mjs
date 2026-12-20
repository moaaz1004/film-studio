import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';

// Render one time range of the film: --start S --end E --out file.mp4
const root = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf('--' + name); return i < 0 ? dflt : argv[i + 1]; };
const start = Number(arg('start', 0)), end = Number(arg('end', 8));
const out = path.resolve(root, arg('out', `output/range-${start}-${end}.mp4`));
const fps = 30;
mkdirSync(path.dirname(out), {recursive: true});

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-gpu-sandbox']});
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1});
  page.on('pageerror', (e) => { console.error('pageerror', e); process.exitCode = 1; });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href + '?render=1');
  await page.evaluate(() => window.ready);
  await page.waitForFunction(() => typeof window.renderAt === 'function');
  const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', 'pipe:0',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '18', '-movflags', '+faststart', out],
    {stdio: ['pipe', 'inherit', 'inherit']});
  const done = once(ff, 'close');
  let failed;
  ff.stdin.on('error', (e) => { failed = e; });
  const from = Math.round(start * fps), to = Math.round(end * fps);
  for (let i = from; i < to; i++) {
    if (failed) throw failed;
    const data = await page.evaluate((t) => {
      window.renderAt(t);
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.94).split(',')[1];
    }, i / fps);
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain');
    if ((i - from) % 300 === 0) console.log('frame', i - from, '/', to - from);
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error('ffmpeg exited ' + code);
  console.log(out);
} finally { await browser.close(); }
