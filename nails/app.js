'use strict';
const C = window.CONTACT, SLOTS = 12, MAX_VIDEO = 24e6; // GitHub يرفض رفع ملف أكبر من 25 ميغابايت عبر المتصفح
const $ = id => document.getElementById(id);
const published = window.STORE || {version: 0, posts: []};
let draft = null, editing = null, pendingImg = '', pendingVideo = '', buying = null;
const isAdmin = () => location.hash === '#admin';
const list = () => isAdmin() && draft ? draft.posts : published.posts;
const nameOf = p => p.title || (p.desc || '').split('\n')[0].slice(0, 90) || 'منشور بدون عنوان';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
}

// المسودة تُحفظ في IndexedDB لأن الصور أكبر من سعة localStorage
function db(mode, run) {
  return new Promise((ok, no) => {
    const open = indexedDB.open('basmala-nails', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('s');
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('s', mode), r = run(tx.objectStore('s'));
      tx.oncomplete = () => { open.result.close(); ok(r.result); };
      tx.onerror = tx.onabort = () => no(tx.error);
    };
  });
}
async function commit(posts) {
  const next = {version: Date.now(), posts};
  await db('readwrite', s => s.put(next, 'draft'));
  draft = next;
  render();
}

// الفيديو المضاف حديثًا يُحفظ كملف (Blob) في المسودة، والمنشور يُحفظ كمسار
const urls = new WeakMap();
function videoSrc(v) {
  if (typeof v === 'string') return v;
  if (!urls.has(v)) urls.set(v, URL.createObjectURL(v));
  return urls.get(v);
}

// رسم بطاقة الأظافر: art = [لون الظفر، ألوان الأطراف، لون المبرد]
const NAIL = 'M0 9Q0 0 9 0T18 9V34Q18 38 14 38H4Q0 38 0 34Z';
function drawing(art) {
  if (art === 'hand') return $('artHand').innerHTML;
  if (art === 'lash') return $('artLash').innerHTML;
  const safe = v => /^#[0-9a-f]{3,8}$/i.test(v) ? v : '#ee7f7c', [base, tips, file] = art;
  let nails = '';
  for (let i = 0; i < 10; i++) {
    const x = 38 + (i % 5) * 23, y = 118 + (i > 4) * 50, tip = tips.length && tips[i % tips.length];
    nails += `<g transform="translate(${x} ${y})"><path d="${NAIL}" fill="${safe(base)}"/>${tip ? `<path d="M0 30Q9 23 18 30V34Q18 38 14 38H4Q0 38 0 34Z" fill="${safe(tip)}"/>` : ''}<path d="M4.5 9V24" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/></g>`;
  }
  return `<svg viewBox="0 0 220 260" aria-hidden="true"><path d="M14 246V104a96 90 0 0 1 192 0v142a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6Z" fill="#fff"/><g fill="none" stroke="#2b1418" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M110 50C92 30 78 38 82 48s18 8 28 2c10 6 24 8 28-2s-10-18-28 2Z"/><path d="M108 52q-4 18-14 30M112 52q4 18 14 30"/></g>${nails}<rect x="162" y="112" width="18" height="100" rx="9" fill="${safe(file)}"/><path d="M60 230h100" stroke="#2b1418" stroke-width="2" opacity=".2" stroke-linecap="round"/></svg>`;
}

function card(p, admin) {
  const c = el('article', 'card');
  if (p.video) {
    const v = el('video'); v.src = videoSrc(p.video); if (p.img) v.poster = p.img; v.controls = true; v.preload = 'none'; v.playsInline = true;
    v.setAttribute('aria-label', 'فيديو: ' + nameOf(p)); c.append(v);
  } else if (p.img) {
    const i = el('img'); i.src = p.img; i.alt = nameOf(p); i.loading = 'lazy'; c.append(i);
  } else if (p.art) {
    const a = el('div', 'art'); a.innerHTML = drawing(p.art); a.append(el('span', '', 'رسم توضيحي')); c.append(a);
  } else c.append(el('div', 'noimg', 'بدون صورة'));
  const b = el('div', 'in');
  b.append(el('h3', '', nameOf(p)));
  const d = el('p', p.desc ? 'desc cut' : 'miss', p.desc || 'أضف وصف هذا المنشور قبل النشر');
  if (p.desc || admin) b.append(d);
  if (p.desc) {
    const m = el('button', 'more', 'اقرئي الوصف كاملاً');
    m.onclick = () => { m.textContent = d.classList.toggle('cut') ? 'اقرئي الوصف كاملاً' : 'إخفاء'; };
    b.append(m);
  }
  if (p.price) b.append(el('p', 'price', p.price));
  const buy = el('button', 'btn', 'اشتري الآن');
  buy.onclick = () => { buying = p; $('buyItem').textContent = nameOf(p); $('buy').showModal(); };
  b.append(buy);
  if (admin) {
    const t = el('div', 'tools'), e = el('button', '', 'تعديل'), x = el('button', '', 'حذف');
    e.onclick = () => openEdit(p);
    x.onclick = () => { if (confirm('حذف هذا المنشور؟')) commit(draft.posts.filter(o => o.id !== p.id)).catch(fail); };
    t.append(e, x); b.append(t);
  }
  c.append(b);
  return c;
}

function render() {
  const admin = isAdmin(), q = $('q').value.trim().toLowerCase(), all = list();
  const shown = all.filter(p => [p.title, p.desc, p.price].join(' ').toLowerCase().includes(q));
  $('admin').hidden = !admin;
  $('searchBox').hidden = !all.length;
  $('status').textContent = `عدد المنشورات: ${all.length}. التغييرات محفوظة على هذا الجهاز فقط، ولا يراها الزبائن حتى تنزّل ملفات النشر وترفعها كلها إلى مجلد nails.`;
  $('export').disabled = !all.length;
  $('empty').hidden = !!shown.length || (admin && !q);
  $('empty').textContent = q ? 'لا يوجد منشور بهذا الاسم. جرّبي كلمة أخرى.' : 'المنشورات قيد الإضافة. راسلينا على فيسبوك لمعرفة المتوفر اليوم.';
  $('grid').replaceChildren(...shown.map(p => card(p, admin)));
  if (admin && !q) for (let i = 0; i < SLOTS; i++) {
    const a = el('button', 'add'); a.append(el('b', '', '+'), el('span', '', 'إضافة منشور أو صورة أو فيديو'));
    const buy = el('span', 'btn', 'اشتري الآن'); buy.setAttribute('aria-hidden', 'true'); a.append(buy); // معاينة: الزر يعمل بعد حفظ المنشور
    a.onclick = () => openEdit(null); $('grid').append(a);
  }
  // زر «اقرأ الوصف» يظهر فقط عندما يكون النص مقصوصًا
  for (const d of document.querySelectorAll('.desc')) d.nextSibling.hidden = d.scrollHeight <= d.clientHeight + 1;
}

function toJpeg(src, w, h) {
  const k = Math.min(1, 800 / Math.max(w, h)), c = el('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', .75); // سفاري لا يدعم ترميز WebP ويعيد PNG كبيرًا
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', .75);
}
// لقطة من الفيديو تُستعمل غلافًا؛ إن تعذّرت يبقى الفيديو بلا غلاف
function frame(url) {
  return new Promise(ok => {
    const v = el('video'), t = setTimeout(() => ok(''), 8000), done = s => { clearTimeout(t); ok(s); };
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
    v.onseeked = () => { try { done(toJpeg(v, v.videoWidth, v.videoHeight)); } catch { done(''); } };
    v.onerror = () => done('');
    v.src = url; v.load();
  });
}
// يعيد {img, video}، ويرمي رسالة عربية إن لم يصلح الملف
async function readMedia(file) {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('video/')) {
      if (file.size > MAX_VIDEO) throw new Error('حجم الفيديو أكبر من 24 ميغابايت. اختر فيديو أقصر أو أقل جودة.');
      return {img: await frame(url), video: file};
    }
    const i = new Image(); i.src = url;
    try { await i.decode(); } catch { throw new Error('تعذّر فتح هذا الملف. اختر صورة JPG أو PNG، أو فيديو MP4.'); }
    return {img: toJpeg(i, i.naturalWidth, i.naturalHeight), video: ''};
  } finally { URL.revokeObjectURL(url); }
}
const fail = () => alert('تعذّر الحفظ على هذا الجهاز. تأكد من وجود مساحة ومن أنك لست في وضع التصفح الخفي.');

function preview(img, video) {
  pendingImg = img || ''; pendingVideo = video || '';
  $('prev').hidden = !img; if (img) $('prev').src = img;
  $('dropT').textContent = video ? 'تم اختيار الفيديو. اضغط للتغيير' : img ? 'تغيير الصورة' : 'اختر صورة أو فيديو';
}
function openEdit(p) {
  editing = p; const f = $('editF'); f.reset();
  $('editT').textContent = p ? 'تعديل المنشور' : 'منشور جديد';
  $('editErr').textContent = '';
  f.elements.title.value = p?.title || ''; f.elements.desc.value = p?.desc || ''; f.elements.price.value = p?.price || '';
  preview(p?.img, p?.video); $('edit').showModal();
}
$('editF').elements.file.onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $('editErr').textContent = ''; $('dropT').textContent = 'جارٍ تجهيز الملف…'; $('editSave').disabled = true;
  try { const m = await readMedia(f); preview(m.img, m.video); }
  catch (err) { preview(pendingImg, pendingVideo); $('editErr').textContent = err.message; }
  finally { $('editSave').disabled = false; }
};
$('editF').onsubmit = async e => {
  e.preventDefault(); const f = e.target.elements;
  const p = {...editing, id: editing?.id || crypto.randomUUID?.() || String(Date.now()), title: f.title.value.trim(), desc: f.desc.value.trim(), price: f.price.value.trim(), img: pendingImg, video: pendingVideo};
  try {
    await commit(editing ? draft.posts.map(o => o.id === p.id ? p : o) : [...draft.posts, p]);
    $('edit').close();
  } catch { $('editErr').textContent = 'تعذّر الحفظ على هذا الجهاز. تأكد من وجود مساحة كافية.'; }
};
$('bulk').onchange = async e => {
  const add = []; let bad = 0;
  for (const f of e.target.files) {
    try { add.push({id: Date.now() + '-' + add.length, title: '', desc: '', price: '', ...await readMedia(f)}); } catch { bad++; }
  }
  e.target.value = '';
  if (add.length) await commit([...draft.posts, ...add]).catch(fail);
  if (bad) alert(`تعذّرت إضافة ${bad} من الملفات. الفيديو يجب ألا يتجاوز 24 ميغابايت.`);
};
$('export').onclick = () => {
  const missing = draft.posts.filter(p => !p.desc).length;
  if (missing && !confirm(`${missing} من المنشورات بدون وصف. هل تريد المتابعة؟`)) return;
  const files = [];
  const posts = draft.posts.map(p => {
    if (!(p.video instanceof Blob)) return p;
    const ext = (p.video.name || '').match(/\.(\w{2,4})$/)?.[1].toLowerCase() || 'mp4', name = `video-${p.id}.${ext}`;
    files.push([name, p.video]);
    return {...p, video: name};
  });
  files.unshift(['posts.js', new Blob(['window.STORE = ' + JSON.stringify({...draft, posts}) + ';\n'], {type: 'text/javascript'})]);
  if (files[0][1].size > MAX_VIDEO) return alert('ملف المنشورات أكبر مما يقبله GitHub. احذف بعض المنشورات القديمة ثم أعد المحاولة.');
  // مهلة بين الملفات لأن المتصفح يتجاهل التنزيلات المتزامنة
  files.forEach(([name, blob], i) => setTimeout(() => {
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }, i * 700));
};
$('buyF').onsubmit = e => {
  e.preventDefault(); const f = new FormData(e.target);
  const msg = ['السلام عليكم، أريد: ' + nameOf(buying), buying.price && 'السعر: ' + buying.price, 'الكمية: ' + f.get('qty'), 'الاسم: ' + f.get('name'), 'الهاتف: ' + f.get('phone'), 'الولاية: ' + f.get('wilaya'), f.get('note') && 'ملاحظة: ' + f.get('note')].filter(Boolean).join('\n');
  if (C.phone) {
    window.open(`https://wa.me/${C.phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    return $('buy').close();
  }
  // ماسنجر لا يقبل رسالة جاهزة في الرابط، لذلك تُنسخ الرسالة وتلصقها الزبونة
  $('msg').value = msg; $('buyF').hidden = true; $('sent').hidden = false; copyMsg();
};
async function copyMsg() {
  const m = $('msg'); let ok = true;
  try { await navigator.clipboard.writeText(m.value); } catch { m.focus(); m.select(); ok = document.execCommand('copy'); }
  $('copied').textContent = ok ? 'تم نسخ طلبك. افتحي ماسنجر والصقيه في المحادثة.' : 'انسخي النص التالي، ثم الصقيه في محادثة ماسنجر.';
}
$('copy').onclick = copyMsg;
$('buy').onclose = () => { $('buyF').hidden = false; $('sent').hidden = true; };

// معلومات التواصل من config.js
const local = C.phone.replace(/^213/, '0').replace(/(\d{2})(?=\d)/g, '$1 ');
const href = {phone: 'tel:+' + C.phone, whatsapp: 'https://wa.me/' + C.phone, facebook: 'https://www.facebook.com/profile.php?id=' + C.facebookId, messenger: 'https://m.me/' + C.facebookId, instagram: `https://www.instagram.com/${C.instagram}/`};
const label = {phone: local, facebook: C.facebookName, instagram: '@' + C.instagram};
for (const a of document.querySelectorAll('[data-c]')) {
  const k = a.dataset.c;
  a.href = href[k];
  (a.closest('li') || a).hidden = k === 'instagram' ? !C.instagram : k === 'phone' || k === 'whatsapp' ? !C.phone : false;
  if (k !== 'phone') { a.target = '_blank'; a.rel = 'noopener'; }
  const b = a.querySelector('b'); if (b) b.textContent = label[k];
}
$('send').textContent = C.phone ? 'أرسلي الطلب عبر واتساب' : 'جهّزي الطلب لماسنجر';
$('heroArt').innerHTML = [2, 0, 1].map(i => drawing([['#ee7f7c', [], '#f3b3b0'], ['#f08f8a', ['#ffd24d', '#5b9be0'], '#a6dc6b'], ['#e2925a', [], '#b9a2e6']][i])).join('');
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('q').oninput = render;
addEventListener('hashchange', () => { render(); if (isAdmin()) $('admin').scrollIntoView(); });

(async () => {
  try { draft = await db('readonly', s => s.get('draft')); } catch {}
  // بعد رفع ملف أحدث يصبح المنشور هو المرجع
  if (!draft || draft.version <= published.version) draft = {version: published.version, posts: [...published.posts]};
  render(); if (isAdmin()) $('admin').scrollIntoView();
})();
