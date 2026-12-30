'use strict';
const WA = '213667781547', SLOTS = 10;
const $ = id => document.getElementById(id);
const published = window.STORE || {version: 0, posts: []};
let draft = null, editing = null, pendingImg = '', buying = null;
const isAdmin = () => location.hash === '#admin';
const list = () => isAdmin() && draft ? draft.posts : published.posts;
const nameOf = p => p.title || (p.desc || '').split('\n')[0].slice(0, 90) || 'سلعة بدون عنوان';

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
    const open = indexedDB.open('jomla', 1);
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

function card(p, admin) {
  const c = el('article', 'card');
  if (p.video) {
    const v = el('video'); v.src = p.video; v.poster = p.img; v.controls = true; v.preload = 'none'; v.playsInline = true;
    v.setAttribute('aria-label', 'فيديو: ' + nameOf(p)); c.append(v);
  } else if (p.img) {
    const i = el('img'); i.src = p.img; i.alt = nameOf(p); i.loading = 'lazy'; c.append(i);
  } else c.append(el('div', 'noimg', 'بدون صورة'));
  const b = el('div', 'in');
  b.append(el('h3', '', nameOf(p)));
  const d = el('p', p.desc ? 'desc cut' : 'miss', p.desc || 'أضف وصف هذا المنشور قبل النشر');
  if (p.desc || admin) b.append(d);
  if (p.desc) {
    const m = el('button', 'more', 'اقرأ الوصف كاملاً');
    m.onclick = () => { m.textContent = d.classList.toggle('cut') ? 'اقرأ الوصف كاملاً' : 'إخفاء'; };
    b.append(m);
  }
  if (p.price) b.append(el('p', 'price', p.price));
  const buy = el('button', 'btn', 'اشترِ الآن');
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
  $('status').textContent = `عدد المنشورات: ${all.length}. التغييرات محفوظة على هذا الجهاز فقط، ولا يراها الزبائن حتى تنزّل ملف النشر وترفعه مكان posts.js.`;
  $('export').disabled = !all.length;
  $('empty').hidden = !!shown.length || (admin && !q);
  $('empty').textContent = q ? 'لا توجد سلعة بهذا الاسم. جرّب كلمة أخرى.' : 'السلع قيد الإضافة. اتصل بنا على 0667781547 لمعرفة المتوفر اليوم.';
  $('grid').replaceChildren(...shown.map(p => card(p, admin)));
  if (admin && !q) for (let i = 0; i < SLOTS; i++) {
    const a = el('button', 'add'); a.append(el('b', '', '+'), el('span', '', 'إضافة منشور'));
    a.onclick = () => openEdit(null); $('grid').append(a);
  }
  // زر «اقرأ الوصف» يظهر فقط عندما يكون النص مقصوصًا
  for (const d of document.querySelectorAll('.desc')) d.nextSibling.hidden = d.scrollHeight <= d.clientHeight + 1;
}

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const i = new Image(); i.src = url; await i.decode();
    const k = Math.min(1, 900 / Math.max(i.naturalWidth, i.naturalHeight)), c = el('canvas');
    c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .78);
  } finally { URL.revokeObjectURL(url); }
}
const fail = () => alert('تعذّر الحفظ على هذا الجهاز. تأكد من وجود مساحة ومن أنك لست في وضع التصفح الخفي.');

function preview(src) {
  pendingImg = src || '';
  $('prev').hidden = !src; if (src) $('prev').src = src;
  $('dropT').textContent = src ? 'تغيير الصورة' : 'اختر صورة المنشور';
}
function openEdit(p) {
  editing = p; const f = $('editF'); f.reset();
  $('editT').textContent = p ? 'تعديل المنشور' : 'منشور جديد';
  $('editErr').textContent = '';
  f.elements.title.value = p?.title || ''; f.elements.desc.value = p?.desc || ''; f.elements.price.value = p?.price || '';
  preview(p?.img); $('edit').showModal();
}
$('editF').elements.file.onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { preview(await shrink(f)); $('editErr').textContent = ''; }
  catch { $('editErr').textContent = 'تعذّر فتح هذه الصورة. اختر صورة JPG أو PNG.'; }
};
$('editF').onsubmit = async e => {
  e.preventDefault(); const f = e.target.elements;
  const p = {...editing, id: editing?.id || crypto.randomUUID?.() || String(Date.now()), title: f.title.value.trim(), desc: f.desc.value.trim(), price: f.price.value.trim(), img: pendingImg};
  try {
    await commit(editing ? draft.posts.map(o => o.id === p.id ? p : o) : [...draft.posts, p]);
    $('edit').close();
  } catch { $('editErr').textContent = 'تعذّر الحفظ على هذا الجهاز. تأكد من وجود مساحة كافية.'; }
};
$('bulk').onchange = async e => {
  const add = []; let bad = 0;
  for (const f of e.target.files) {
    try { add.push({id: Date.now() + '-' + add.length, title: '', desc: '', price: '', img: await shrink(f)}); } catch { bad++; }
  }
  e.target.value = '';
  if (add.length) await commit([...draft.posts, ...add]).catch(fail);
  if (bad) alert(`تعذّر فتح ${bad} من الصور.`);
};
$('export').onclick = () => {
  const missing = draft.posts.filter(p => !p.desc).length;
  if (missing && !confirm(`${missing} من المنشورات بدون وصف. هل تريد المتابعة؟`)) return;
  const a = el('a');
  a.href = URL.createObjectURL(new Blob(['window.STORE = ' + JSON.stringify(draft) + ';\n'], {type: 'text/javascript'}));
  a.download = 'posts.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('buyF').onsubmit = e => {
  e.preventDefault(); const f = new FormData(e.target);
  const msg = ['السلام عليكم، أريد شراء:', nameOf(buying), buying.price && 'السعر: ' + buying.price, 'الكمية: ' + f.get('qty'), 'الاسم: ' + f.get('name'), 'الهاتف: ' + f.get('phone'), 'الولاية: ' + f.get('wilaya'), 'التوصيل: كازي تور', f.get('note') && 'ملاحظة: ' + f.get('note')].filter(Boolean).join('\n');
  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  $('buy').close();
};
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('q').oninput = render;
addEventListener('hashchange', () => { render(); if (isAdmin()) $('admin').scrollIntoView(); });

(async () => {
  try { draft = await db('readonly', s => s.get('draft')); } catch {}
  // بعد رفع ملف أحدث يصبح المنشور هو المرجع
  if (!draft || draft.version <= published.version) draft = {version: published.version, posts: [...published.posts]};
  render(); if (isAdmin()) $('admin').scrollIntoView();
})();
