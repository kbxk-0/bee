# GAME-TABLE-SPEC.md — عقد الطاولة المشتركة (v1.3)

كل لعبة في bee، الحالية والقادمة، تُعرض على **نفس الطاولة**. اللعبة تُبنى خارج المشروع، وعند دمجها (بطلبك «ادمج») أربطها بهذا العقد. المبدأ: المقاس ثابت، والمظهر (طاولة + إطار) يتبدّل من الثيم فقط (المتجر لاحقًا).

## 1) الربط
في `<head>` اللعبة:
```html
<script src="../js/table-layout.js"></script>
<link rel="stylesheet" href="../css/game-table.css">   <!-- آخر شي، بعد أي <style> خاص باللعبة -->
```
لا خطوط خارجية. الخط Tajawal يأتي من الملف.

## 2) هيكل صفحة اللعب
```html
<div class="sc on" id="game">
  <div class="g-header">  <button class="hb">…</button>  <div class="g-info"><b>اسم اللعبة</b><div class="g-sub">…</div></div>  …  </div>
  <div class="table-area">
    <div class="bee-table" id="beeTable"><svg class="bee-lat"></svg>
      <div class="ornate-inner">  محتوى وسط الطاولة (وعاء، لوحة انتظار…)  </div>
    </div>
    <div id="oppSeats"></div>        <!-- المقاعد يرسمها المحرّك -->
  </div>
  <div class="my-bar"> … أزرار اللعبة + .me-row (صورتي + اسمي + رصيدي) … </div>   <!-- الدوك -->
</div>
```
- أنت (اللاعب) **دائمًا أسفل الشاشة في الدوك**. بقية اللاعبين على حافة الطاولة موزّعين بالتساوي بعكس عقارب الساعة، ويبدأ الأول من منتصف الأعلى عند لاعبين اثنين.
- لوحة الانتظار تكون داخل `.ornate-inner` وتُخفى بـ `.hidden`.

## 3) واجهة المحرّك (`js/table-layout.js`)
| الدالة | الغرض |
|---|---|
| `renderTableSeats(el, players, myId, {showBalance, cardCount})` | يرسم مقاعد اللاعبين (من 2 إلى 12) ويحجّم الطاولة |
| `renderTablePlaceholders(el, totalSeats, joined, myId)` | مقاعد قبل البدء (فارغة أو فيها لاعب انضم) |
| `tlLayout(areaEl, slots)` | لو اللعبة ترسم مقاعدها بنفسها: يضبط حجم الطاولة ويرجع المواضع |
| `beeApplyTableTheme(skin, frame)` | يبدّل الطاولة/الإطار؛ يقرأ `bee_table_skin` / `bee_table_frame` من التخزين المحلي |

اللاعب كائن: `{id, name, avatar, photoURL?, bal?}`.
معرّفات المقعد التي تعتمد عليها اللعبة: `seat_<id>` `av_<id>` (`.oav`, `.active` للدور) `np_<id>` (`.npill`, `.act`) `bal_<id>` `nb_<id>`. حلقة المؤقّت: `.tring .tm` تُضبط بـ `strokeDashoffset`.
مقاعد اللاعبين قابلة لإعادة الرسم عند تغيّر المقاس تلقائيًا (ResizeObserver).

## 4) الثيمات (تُبدَّل من المتجر لاحقًا)
`<html data-skin="ebony|ruby|emerald|sapphire|ivory" data-frame="gold|silver|ember|aurora">` — الأصول في `assets/table/`.

## 5) قواعد التصميم داخل اللعبة
- ألوان: الذهبي `#E2B04C`، الفاتح `#F6DD9A`، الأبنوس `#0B0B0D`. ممنوع الأخضر المخملي والأصفر الصارخ.
- أزرار الإجراء الأساسي سداسية ممدودة ذهبية، الثانوية بإطار ذهبي خفيف.
- لا إيموجي كأيقونات تحكم: SVG. (إيموجي صور اللاعبين مسموح.)
- القائمة والدردشة والملصقات: ورقة سفلية (`.side-menu`, `.qc-panel`, `.stk-panel`).
- الأرقام لاتينية (`toLocaleString('en-US')`).
- الاسم والصورة يصلان عبر `?name=&avatar=`. الرجوع: `document.referrer` أو `../index.html`.

## 6) الورق
الورق يُنشأ من `createCard()` في `js/cards.js` فقط، ويتحجّم بمتغيّرات CSS في صفحة اللعبة (`--cw` / `--ch`). (جاري استبدال الصور الخارجية برسم SVG أصلي.)

## 7) الألعاب الحالية
- مليون (4–12): على المحرّك بالكامل.
- طنج (2): على المحرّك (مقعد الخصم على الحافة، القواعد والمنازل فوق الطاولة، كوماتي والأزرار في الدوك، المقاسات تُحسب في `tjFit()`).
- تحدّي الدقيقة (2): الطاولة والدوك من المحرّك، ومنطق اللعبة (`minute-game.js`) لم يتغيّر إلا نصوصًا.
- `silent-showdown` و`warzone`: موجودتان في `games/` وغير مرتبطتين بالتطبيق.

## شاشة النتيجة المشتركة (BeeFlow) — v1.4
كل لعبة تعرض نهاية الجولة/المباراة عبر `BeeFlow.result()` فقط (ممنوع بناء شاشة نتيجة خاصة باللعبة).

- الملفات: `css/game-flow.css` و `js/game-flow.js` — تُضاف في `<head>` بعد `game-table.css`.
- الاستدعاء: `BeeFlow.result({ kicker, title, sub, tone:'win'|'lose'|'draw', prop, rows, primary, secondary, autoClose })` و`BeeFlow.hide()` و`BeeFlow.isOpen()`.
- الصفوف: `{ pos, name, sub, avatar, value, valueTone:'pos'|'neg', unit:'chip'|'coin', tag, win, cards:[عناصر] }`.
- `unit:'chip'` = رقاقات اللعبة (سداسي ذهبي)، `unit:'coin'` = كوينز الحساب (صورة العملة). لا تخلط بينهما.
- الأزرار: `primary` (ذهبي، الإجراء الموصى به) و`secondary` (رمادي). تُثبَّت أسفل الورقة ولا تختفي مع التمرير.
- لا إيموجي ولا بيانات وهمية: الصفوف من بيانات اللعبة الفعلية فقط.
