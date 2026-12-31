# الإعلان التجاري: Ismail Photography Designer

فيديو 9:16، مدته 54 ثانية، 30 إطاراً في الثانية، مبني بالكامل بالكود (ثلاثي الأبعاد + موشن + صوت).

## استبدال المنتجات التجريبية بمنتجات الزبون
1. ضع صور الزبون داخل `assets/`.
2. عدّل المسارات في `config.json`: `showcase` (شاشات الهواتف والمكعب)، `store` (المتجر)، `dissolve`، `grade`، `eye`.
3. لاستبدال قارورة العطر في كل المشاهد: ضع صورة PNG شفافة في `heroProduct`.
4. رقم الهاتف وحساب تيك توك في الملف نفسه.
5. احذف مجلد `out/seg_*` القديم ثم نفّذ `npm i && npm run preview`، وللنسخة النهائية `npm run build`.

## الألوان
لوحة الألوان في `lib/engine.js` تحت اسم `TH` (الخلفية والنصوص)، والمواد المعدنية تحت اسم `M`.

## استبدال الصوت بتسجيل حقيقي
ضع مقاطعك مكان الملفات `audio/vo/c01_s1.wav` إلى `c10_s1.wav` و`brand.wav`، ثم:
`python audio/cues.py && python audio/score.py`
فيُعاد حساب توقيت كل المشاهد والموسيقى تلقائياً على صوتك (يتطلب numpy, scipy, soundfile, faster-whisper).

## المصادر والحقوق
- الموسيقى والمؤثرات الصوتية: أصلية، مولّدة في `audio/score.py`.
- التعليق: نموذج Habibi-TTS للهجة الجزائرية (Apache 2.0) بصوت اصطناعي مرجعي من Supertonic 3 (OpenRAIL). اسم العلامة بالإنجليزية من Supertonic 3.
- الصور: مولّدة بالذكاء الاصطناعي بنموذج LCM Dreamshaper v7 (MIT).
- الخطوط: Alexandria و Montserrat (SIL OFL).

## النسخة القصيرة السريعة (17.6 ثانية)
- المشاهد في `film2.js`، الصور والهاتف في `config2.json`، التوقيت في `cues2.json`.
- الصوت المعتمد هو رقم 2: `VOICE=2 python audio/cues2.py && VOICE=2 python audio/score2.py` ينتج `audio/mix2_2.wav` (وهو نفسه `audio/mix2.wav`). بقية الأصوات في `audio/voices.json`.
- الإخراج: `node render.mjs --film 2 --w 1080 --workers 4 --crf 17 --out out/short_v.mp4` ثم دمج `audio/mix2.wav` بواسطة ffmpeg.
