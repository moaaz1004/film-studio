# عنبر الموت — حزمة الرندر (GitHub Actions / أي لينكس)

فيلم وثائقي عربي ٢٢:١٠ مقسّم ٨ فصول. كل فصل مشروع رندر مستقل: صوت + `work/scenes.json` + `work/words.json` + صوره.
الرندر بيتم بـ Playwright (Chromium) بيفتح `tools/board.html` ويلتقط كل فريم، بعدين ffmpeg بيجمع.

## ١. المتطلبات
- Linux، Python ≥ 3.9، ffmpeg على PATH.
- `pip install -r requirements.txt` → playwright, numpy, pillow, scipy، وبعدها `python -m playwright install --with-deps chromium`.
- **إنترنت وقت الرندر**: الخطوط (Amiri, Cairo, Courier Prime) بتتحمّل من Google Fonts جوه `tools/board.html`. من غير نت، العربي هيطلع مربعات.
- مفيش whisper ولا موديلات: التوقيتات جاهزة في `work/words.json`.

## ٢. أمر الرندر
```bash
cd anbar
chmod +x render.sh
./render.sh plan 8          # يطبع أوامر كل الشرائح (١٧٨ شريحة × ٨ ث)
./render.sh slice ch01 0 8  # شريحة واحدة -> ch01/out/slices/000.mp4
./render.sh assemble ch01   # يجمع شرائح الفصل + المؤثرات + المكس -> ch01/out/final.mp4
./render.sh join            # يجمع الفصول الثمانية -> out/full-1080p.mp4
```
على Actions: كل جوب يشغّل شريحة أو أكتر (شريحة ٨ ث ≈ ٤٠-٦٠ ث على رانر عادي)، وبعد ما تخلص شرائح الفصل شغّل `assemble`، وفي الآخر `join`.
`./render.sh whole chNN` يترندر الفصل كله في عملية واحدة (أسرع لو الجهاز قوي)، بس بيحتاج ~١٢-١٥ دقيقة.

## ٣. الفصول
| الفصل | المدة (ث) | الصوت | السينز |
|---|---|---|---|
| ch01 | 176.84 | ch01/voice.mp3 | ch01/work/scenes.json |
| ch02 | 172.20 | ch02/voice.mp3 | ch02/work/scenes.json |
| ch03 | 206.20 | ch03/voice.mp3 | ch03/work/scenes.json |
| ch04 | 171.96 | ch04/voice.mp3 | ch04/work/scenes.json |
| ch05 | 155.00 | ch05/voice.mp3 | ch05/work/scenes.json |
| ch06 | 153.72 | ch06/voice.mp3 | ch06/work/scenes.json |
| ch07 | 151.72 | ch07/voice.mp3 | ch07/work/scenes.json |
| ch08 | 142.60 | ch08/voice.mp3 | ch08/work/scenes.json |
الإجمالي 1330.24 ث = ٢٢:١٠.

## ٤. المقاس
- 1920×1080، 30 fps، H.264 (libx264, crf 18, preset veryfast)، صوت AAC.
- الماستر المتوقع ≈ ٢.١ جيجا. لو محتاج أصغر: `ffmpeg -i out/full-1080p.mp4 -vf scale=1280:720 -c:v libx264 -crf 26 -preset ultrafast -c:a aac -b:a 96k out/full-720p.mp4`.

## ٥. المسارات
- كل المسارات **نسبية لفولدر الفصل**: `images/xx.jpg`، `work/maps/alexandria.json`، `voice.mp3`.
- `tools/` مشترك في جذر الحزمة؛ `render.py` بيدور عليه في `./tools`.
- كل فصل واخد نسخة من الصور اللي بيستخدمها بس (مش كل الصور) عشان الحزمة تفضل صغيرة.

## ٦. خطوات التجميع بعد الشرائح
1. `./render.sh assemble chNN` → بيـ concat الشرائح (`-c copy`) → `work/video.mp4`، بعدين `render.py sfx` (مؤثرات مولّدة) و`render.py final` (مكس الصوت مع النارّيشن).
2. كرّر لكل فصل.
3. `./render.sh join` → `out/full-1080p.mp4`.
4. تحقّق: `ffprobe -v error -show_entries format=duration -of csv=p=0 out/full-1080p.mp4` لازم يطلع ≈ 1330.3.

## ٧. ملاحظات
- كل الشرائح بنفس الإعدادات، فـ concat بـ `-c copy` آمن.
- لو شريحة فشلت، أعد تشغيل نفس `slice` بنفس الرقم (بيستبدل الملف).
- `./render.sh check chNN` بيقول لو فيه صورة/خط ناقص قبل ما تبدأ.
- الملفات الناتجة (`out/`) مش جوه الحزمة الأصلية.
