import { configured, sb, upload } from './db.js';

/* ======================= HELPERS ======================= */
const $  = s => document.querySelector(s);
const $$ = (s,r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let toastT;
function toast(msg, bad=false){
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('bad', bad); t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('on'), 2800);
}
function openModal(html){ $('#modalBox').innerHTML = html; $('#modal').classList.add('on'); }
function closeModal(){ $('#modal').classList.remove('on'); $('#modalBox').innerHTML=''; }
$('#modal').addEventListener('click', e => { if (e.target.id==='modal') closeModal(); });
addEventListener('keydown', e => { if (e.key==='Escape') closeModal(); });

const CATS = ['Apariciones','Photoshoots','Candids','Revistas','Capturas'];
const KINDS = ['Cine','Televisión','Documental'];

/* ======================= MODELOS ======================= */
const MODELS = {
  news: {
    label:'Noticias', table:'news', singular:'noticia',
    order:[['sort',{}],['created_at',{ascending:false}]],
    main:r=>r.title, sub:r=>[r.date_label,r.source].filter(Boolean).join(' · '), img:r=>r.image_url,
    fields:[
      {k:'title',      l:'Título',  t:'text', half:true},
      {k:'date_label', l:'Fecha',   t:'text', half:true, ph:'14 de diciembre de 2026'},
      {k:'body',       l:'Texto',   t:'textarea'},
      {k:'source',     l:'Fuente',  t:'text', half:true, ph:'Billboard'},
      {k:'sort',       l:'Orden',   t:'number', half:true},
      {k:'image_url',  l:'Imagen',  t:'image', folder:'news'},
    ],
  },
  music: {
    label:'Música', table:'music', singular:'tema',
    order:[['sort',{}]],
    main:r=>r.title, sub:r=>`${r.kind==='album'?'Álbum':'Single'} · ${r.year}${r.label?` · ${r.label}`:''}`,
    img:r=>r.cover_url,
    fields:[
      {k:'kind',      l:'Tipo',        t:'select', opts:[['album','Álbum'],['single','Single']], half:true},
      {k:'title',     l:'Título',      t:'text', half:true},
      {k:'year',      l:'Año',         t:'text', half:true},
      {k:'label',     l:'Sello o disco', t:'text', half:true, ph:'11:11 Media'},
      {k:'featuring', l:'Con',         t:'text', ph:'con Meghan Trainor'},
      {k:'note',      l:'Descripción', t:'textarea'},
      {k:'sort',      l:'Orden',       t:'number', half:true},
      {k:'cover_url', l:'Tapa',        t:'image', folder:'music'},
    ],
  },
  films: {
    label:'Filmografía', table:'films', singular:'título',
    order:[['year',{ascending:false}],['sort',{}]],
    main:r=>r.title, sub:r=>`${r.year} · ${r.kind}${r.role?` · ${r.role}`:''}`,
    fields:[
      {k:'title', l:'Título', t:'text', half:true},
      {k:'year',  l:'Año',    t:'number', half:true},
      {k:'kind',  l:'Tipo',   t:'select', opts:KINDS.map(k=>[k,k]), half:true},
      {k:'sort',  l:'Orden',  t:'number', half:true},
      {k:'role',  l:'Papel',  t:'text', ph:'Paige Edwards'},
    ],
  },
  albums: {
    label:'Galería', table:'albums', singular:'álbum',
    order:[['year',{ascending:false}],['sort',{}]],
    main:r=>r.title, sub:r=>`${r.category} · ${r.year} · ${r.date_label}`, img:r=>r.cover_url,
    fields:[
      {k:'title',      l:'Título del evento', t:'text'},
      {k:'category',   l:'Categoría', t:'select', opts:CATS.map(c=>[c,c]), half:true, free:true},
      {k:'year',       l:'Año',       t:'number', half:true},
      {k:'date_label', l:'Fecha',     t:'text', half:true, ph:'18 de diciembre'},
      {k:'sort',       l:'Orden',     t:'number', half:true},
      {k:'cover_url',  l:'Portada',   t:'image', folder:'albums',
       hint:'Si la dejás vacía se usa la primera foto del álbum.'},
    ],
  },
};

const SECTIONS = [
  {id:'news',   label:'Noticias'},
  {id:'albums', label:'Galería'},
  {id:'music',  label:'Música'},
  {id:'films',  label:'Filmografía'},
  {id:'home',   label:'Home'},
  {id:'nav',    label:'Menú y destacados'},
];

/* ======================= AUTENTICACIÓN ======================= */
if (!configured){
  document.body.innerHTML =
    `<div class="login"><form onsubmit="return false">
      <h1>PARIS</h1><div class="cap">Administración</div>
      <div class="err on">Falta configurar Supabase.<br><br>
      Abrí <b>assets/js/config.js</b> y pegá la URL y la clave anónima de tu proyecto.</div>
    </form></div>`;
} else {
  boot();
}

async function boot(){
  try {
    const { data:{ session } } = await sb.auth.getSession();
    session ? showApp() : showLogin();
    sb.auth.onAuthStateChange((_e, s) => s ? showApp() : showLogin());
  } catch (e){ fatal(e); }
}

/* Cualquier error que no se haya atrapado se muestra en pantalla,
   en vez de dejar la página muda. */
function fatal(e){
  const msg = e?.message || String(e);
  console.error(e);
  const login = $('#login'), err = $('#loginErr');
  if (login) login.hidden = false;
  if (err){ err.innerHTML = `<b>Error:</b> ${esc(msg)}`; err.classList.add('on'); }
  else document.body.innerHTML =
    `<div class="login"><form onsubmit="return false"><h1>PARIS</h1>
     <div class="cap">Administración</div>
     <div class="err on"><b>Error:</b> ${esc(msg)}</div></form></div>`;
}
addEventListener('error', e => fatal(e.error || e.message));
addEventListener('unhandledrejection', e => fatal(e.reason));

function showLogin(){ $('#login').hidden = false; $('#app').hidden = true; }

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#loginBtn'), err = $('#loginErr');
  btn.disabled = true; btn.textContent = 'Entrando…'; err.classList.remove('on');
  const { error } = await sb.auth.signInWithPassword({
    email: $('#email').value.trim(), password: $('#pass').value,
  });
  btn.disabled = false; btn.textContent = 'Entrar';
  if (error){
    err.textContent = error.message === 'Invalid login credentials'
      ? 'Correo o contraseña incorrectos.' : error.message;
    err.classList.add('on');
  }
});

$('#logout').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

/* ======================= NAVEGACIÓN ======================= */
let current = 'news';

function showApp(){
  $('#login').hidden = true; $('#app').hidden = false;
  $('#menu').innerHTML = SECTIONS.map(s =>
    `<button data-id="${s.id}" class="${s.id===current?'on':''}">${s.label}</button>`).join('');
  $$('#menu button').forEach(b => b.onclick = () => { current = b.dataset.id; showApp(); });
  render();
}

function render(){
  if (current === 'home') return renderHome();
  if (current === 'nav')  return renderNav();
  if (current === 'albums') return renderAlbums();
  renderList(current);
}

/* ======================= LISTA GENÉRICA ======================= */
async function fetchAll(mk){
  const m = MODELS[mk];
  let q = sb.from(m.table).select('*');
  m.order.forEach(([col,opt]) => q = q.order(col, opt));
  const { data, error } = await q;
  if (error){ toast(error.message, true); return []; }
  return data;
}

async function renderList(mk, extra = ''){
  const m = MODELS[mk];
  $('#view').innerHTML = `
    <div class="head">
      <div><h2>${m.label}</h2><div class="sub">Cargando…</div></div>
      <button class="btn" id="new">+ Nuevo</button>
    </div>${extra}<div class="rows" id="rows"></div>`;
  $('#new').onclick = () => openForm(mk, null);

  const rows = await fetchAll(mk);
  $('.head .sub').textContent = `${rows.length} ${rows.length===1?m.singular:m.singular+'s'}`;
  paint(mk, rows);
}

function paint(mk, rows){
  const m = MODELS[mk];
  $('#rows').innerHTML = rows.length ? rows.map(r => `
    <div class="row">
      <div class="mini">${m.img?.(r) ? `<img src="${esc(m.img(r))}" alt="">` : '—'}</div>
      <div><b>${esc(m.main(r))}</b><small>${esc(m.sub(r))}</small></div>
      <div class="acts">
        ${mk==='albums'?`<button data-photos="${r.id}">Fotos</button>`:''}
        <button data-edit="${r.id}">Editar</button>
        <button class="del" data-del="${r.id}">Borrar</button>
      </div>
    </div>`).join('') : `<div class="none">Todavía no hay nada acá.</div>`;

  $$('[data-edit]').forEach(b => b.onclick = () =>
    openForm(mk, rows.find(r => r.id === b.dataset.edit)));
  $$('[data-del]').forEach(b => b.onclick = () => remove(mk, b.dataset.del));
  $$('[data-photos]').forEach(b => b.onclick = () =>
    openPhotos(rows.find(r => r.id === b.dataset.photos)));
}

async function remove(mk, id){
  const m = MODELS[mk];
  if (!confirm(`¿Borrar este ${m.singular}? No se puede deshacer.`)) return;
  const { error } = await sb.from(m.table).delete().eq('id', id);
  if (error) return toast(error.message, true);
  toast('Borrado.');
  render();
}

/* ======================= FORMULARIO GENÉRICO ======================= */
function field(f, v){
  const id = `f_${f.k}`;
  let input;
  if (f.t === 'textarea')
    input = `<textarea id="${id}">${esc(v)}</textarea>`;
  else if (f.t === 'select')
    input = `<select id="${id}">${f.opts.map(([val,lab]) =>
      `<option value="${esc(val)}"${String(v)===String(val)?' selected':''}>${esc(lab)}</option>`).join('')}
      ${f.free && v && !f.opts.some(o=>o[0]===v) ? `<option value="${esc(v)}" selected>${esc(v)}</option>`:''}</select>
      ${f.free?`<div class="hint">¿Querés una categoría nueva? Escribila acá abajo.</div>
      <input id="${id}_new" placeholder="Nueva categoría (opcional)" style="margin-top:7px">`:''}`;
  else if (f.t === 'image')
    input = `<div class="imgf">
      <div class="prev" id="${id}_prev">${v?`<img src="${esc(v)}" alt="">`:'Sin imagen'}</div>
      <div class="col">
        <input id="${id}" value="${esc(v)}" placeholder="URL de la imagen">
        <input type="file" id="${id}_file" accept="image/*" style="font-size:12px;padding:7px">
      </div></div>`;
  else
    input = `<input type="${f.t==='number'?'number':'text'}" id="${id}" value="${esc(v)}" placeholder="${esc(f.ph||'')}">`;

  return `<div class="f"${f.half?' data-half':''}><label>${esc(f.l)}</label>${input}
    ${f.hint?`<div class="hint">${esc(f.hint)}</div>`:''}</div>`;
}

function openForm(mk, row){
  const m = MODELS[mk];
  openModal(`
    <h3>${row ? 'Editar' : 'Nuevo'} ${m.singular}</h3>
    <div class="err" id="fErr"></div>
    <div class="grid2">${m.fields.map(f=>field(f, row?.[f.k] ?? defaultFor(f))).join('')}</div>
    <div class="actions">
      <button class="btn ghost" id="cancel">Cancelar</button>
      <button class="btn" id="save">Guardar</button>
    </div>`);

  m.fields.filter(f=>f.t==='image').forEach(f => wireImage(f));
  $('#cancel').onclick = closeModal;
  $('#save').onclick = async () => {
    const btn = $('#save'); btn.disabled = true; btn.textContent = 'Guardando…';
    const payload = {};
    for (const f of m.fields){
      let v = $(`#f_${f.k}`).value;
      if (f.free){
        const extra = $(`#f_${f.k}_new`)?.value.trim();
        if (extra) v = extra;
      }
      payload[f.k] = f.t === 'number' ? (parseInt(v,10) || 0) : v;
    }
    const q = row
      ? sb.from(m.table).update(payload).eq('id', row.id)
      : sb.from(m.table).insert(payload);
    const { error } = await q;
    btn.disabled = false; btn.textContent = 'Guardar';
    if (error){ $('#fErr').textContent = error.message; $('#fErr').classList.add('on'); return; }
    closeModal(); toast('Guardado.'); render();
  };
}

function defaultFor(f){
  if (f.k === 'year')  return new Date().getFullYear();
  if (f.t === 'number') return 0;
  if (f.t === 'select') return f.opts[0][0];
  return '';
}

function wireImage(f){
  const id = `f_${f.k}`;
  const file = $(`#${id}_file`), txt = $(`#${id}`), prev = $(`#${id}_prev`);
  const paintPrev = () => prev.innerHTML = txt.value ? `<img src="${esc(txt.value)}" alt="">` : 'Sin imagen';
  txt.oninput = paintPrev;
  file.onchange = async () => {
    const fl = file.files[0]; if (!fl) return;
    prev.textContent = 'Subiendo…';
    try { txt.value = await upload(fl, f.folder); paintPrev(); toast('Imagen subida.'); }
    catch (e){ prev.textContent = 'Error'; toast(e.message, true); }
  };
}

/* ======================= GALERÍA: ÁLBUMES ======================= */
let gCat = null, gYear = null;

async function renderAlbums(){
  const all = await fetchAll('albums');
  const cats = [...new Set(all.map(a=>a.category))];
  if (!cats.includes(gCat)) gCat = cats[0] ?? null;
  const years = [...new Set(all.filter(a=>a.category===gCat).map(a=>a.year))].sort((a,b)=>b-a);
  if (!years.includes(gYear)) gYear = years[0] ?? null;
  const rows = all.filter(a=>a.category===gCat && (gYear===null || a.year===gYear));

  $('#view').innerHTML = `
    <div class="head">
      <div><h2>Galería</h2><div class="sub">${all.length} álbumes en total</div></div>
      <button class="btn" id="new">+ Nuevo álbum</button>
    </div>
    <div class="bar">${cats.map(c=>`<button class="chip ${c===gCat?'on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="bar">${years.map(y=>`<button class="chip ${y===gYear?'on':''}" data-y="${y}">${y}</button>`).join('')}</div>
    <div class="rows" id="rows"></div>`;

  $('#new').onclick = () => openForm('albums', null);
  $$('[data-c]').forEach(b=>b.onclick=()=>{gCat=b.dataset.c;gYear=null;renderAlbums()});
  $$('[data-y]').forEach(b=>b.onclick=()=>{gYear=+b.dataset.y;renderAlbums()});
  paint('albums', rows);
}

/* ======================= GALERÍA: FOTOS ======================= */
async function openPhotos(album){
  $('#view').innerHTML = `
    <div class="head">
      <div><h2>${esc(album.title)}</h2>
        <div class="sub">${esc(album.category)} · ${album.year} · ${esc(album.date_label)}</div></div>
      <button class="btn ghost" id="back">← Volver</button>
    </div>
    <div class="drop" id="drop">
      <b>Arrastrá las fotos acá</b>
      <span>o hacé clic para elegirlas. Podés subir varias de una.</span>
      <input type="file" id="files" accept="image/*" multiple hidden>
    </div>
    <div class="prog" id="prog"><i></i></div>
    <div class="photos" id="photos"></div>`;

  $('#back').onclick = renderAlbums;
  const drop = $('#drop'), input = $('#files');
  drop.onclick = () => input.click();
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => {
    e.preventDefault(); drop.classList.remove('over');
    addPhotos(album, [...e.dataTransfer.files].filter(f=>f.type.startsWith('image/')));
  };
  input.onchange = () => addPhotos(album, [...input.files]);

  await paintPhotos(album);
}

async function paintPhotos(album){
  const { data, error } = await sb.from('photos').select('*').eq('album_id', album.id).order('sort');
  if (error) return toast(error.message, true);
  const photos = data;
  $('#photos').innerHTML = photos.length ? photos.map((p,i)=>`
    <div class="pc" draggable="true" data-id="${p.id}" data-i="${i}">
      <div class="im">
        <img src="${esc(p.url)}" alt="" loading="lazy">
        ${album.cover_url===p.url?`<span class="badge">Portada</span>`:''}
      </div>
      <div class="bot">
        <input value="${esc(p.caption)}" data-cap="${p.id}" placeholder="Epígrafe">
        <div class="pacts">
          <button data-cover="${esc(p.url)}">Portada</button>
          <button class="del" data-rm="${p.id}">Borrar</button>
        </div>
      </div>
    </div>`).join('') : `<div class="none" style="grid-column:1/-1">Este álbum todavía no tiene fotos.</div>`;

  $$('[data-cap]').forEach(i => i.onchange = async () => {
    const { error } = await sb.from('photos').update({caption:i.value}).eq('id', i.dataset.cap);
    toast(error ? error.message : 'Epígrafe guardado.', !!error);
  });
  $$('[data-cover]').forEach(b => b.onclick = async () => {
    const { error } = await sb.from('albums').update({cover_url:b.dataset.cover}).eq('id', album.id);
    if (error) return toast(error.message, true);
    album.cover_url = b.dataset.cover; toast('Portada actualizada.'); paintPhotos(album);
  });
  $$('[data-rm]').forEach(b => b.onclick = async () => {
    if (!confirm('¿Borrar esta foto?')) return;
    const { error } = await sb.from('photos').delete().eq('id', b.dataset.rm);
    if (error) return toast(error.message, true);
    toast('Foto borrada.'); paintPhotos(album);
  });

  wireReorder(album, photos);
}

function wireReorder(album, photos){
  let from = null;
  $$('.pc').forEach(card => {
    card.ondragstart = () => { from = +card.dataset.i; card.classList.add('drag'); };
    card.ondragend   = () => card.classList.remove('drag');
    card.ondragover  = e => e.preventDefault();
    card.ondrop = async e => {
      e.preventDefault();
      const to = +card.dataset.i;
      if (from === null || from === to) return;
      const list = [...photos];
      list.splice(to, 0, list.splice(from, 1)[0]);
      from = null;
      const { error } = await sb.from('photos')
        .upsert(list.map((p,i)=>({ id:p.id, album_id:album.id, url:p.url, caption:p.caption, sort:i })));
      if (error) return toast(error.message, true);
      toast('Orden guardado.'); paintPhotos(album);
    };
  });
}

async function addPhotos(album, files){
  if (!files.length) return;
  const bar = $('#prog'), fill = $('#prog i');
  bar.classList.add('on'); fill.style.width = '0%';
  const { data:last } = await sb.from('photos').select('sort').eq('album_id', album.id)
    .order('sort',{ascending:false}).limit(1);
  let sort = (last?.[0]?.sort ?? -1) + 1;
  let ok = 0;
  for (let i = 0; i < files.length; i++){
    try {
      const url = await upload(files[i], `albums/${album.year}`);
      const { error } = await sb.from('photos').insert({ album_id:album.id, url, sort:sort++ });
      if (error) throw error;
      ok++;
    } catch (e){ toast(`${files[i].name}: ${e.message}`, true); }
    fill.style.width = `${Math.round(((i+1)/files.length)*100)}%`;
  }
  setTimeout(()=>bar.classList.remove('on'), 500);
  toast(`${ok} de ${files.length} foto${files.length>1?'s':''} subida${ok===1?'':'s'}.`);
  paintPhotos(album);
}

/* ======================= HOME ======================= */
const HOME_FIELDS = [
  {k:'hero_title', l:'Título del hero', t:'text', half:true},
  {k:'hero_sub',   l:'Bajada', t:'text', half:true},
  {k:'hero_tag',   l:'Frase', t:'text', half:true, ph:"That's hot."},
  {k:'hero_image', l:'Imagen de fondo del hero', t:'image', folder:'home',
   hint:'Si la dejás vacía queda el degradado rosa animado.'},
  {k:'music_eyebrow', l:'Música · antetítulo', t:'text', half:true},
  {k:'music_title',   l:'Música · título', t:'text', half:true},
  {k:'music_intro',   l:'Música · texto', t:'textarea'},
  {k:'films_eyebrow', l:'Filmografía · antetítulo', t:'text', half:true},
  {k:'films_title',   l:'Filmografía · título', t:'text', half:true},
  {k:'films_intro',   l:'Filmografía · texto', t:'textarea'},
  {k:'gallery_eyebrow', l:'Galería · antetítulo', t:'text', half:true},
  {k:'gallery_title',   l:'Galería · título', t:'text', half:true},
  {k:'gallery_intro',   l:'Galería · texto', t:'textarea'},
  {k:'news_eyebrow', l:'Noticias · antetítulo', t:'text', half:true},
  {k:'news_title',   l:'Noticias · título', t:'text', half:true},
  {k:'footer_note',  l:'Texto del pie', t:'textarea', hint:'Admite etiquetas HTML simples como <br>.'},
];

async function getSetting(key, fallback){
  const { data } = await sb.from('settings').select('value').eq('key', key).maybeSingle();
  return data?.value ?? fallback;
}
async function saveSetting(key, value){
  const { error } = await sb.from('settings').upsert({ key, value });
  toast(error ? error.message : 'Guardado.', !!error);
  return !error;
}

async function renderHome(){
  const h = await getSetting('home', {});
  $('#view').innerHTML = `
    <div class="head"><div><h2>Home</h2>
      <div class="sub">Imágenes y textos de la portada y de cada sección</div></div></div>
    <div class="card">
      <div class="grid2">${HOME_FIELDS.map(f => field(f, h[f.k] ?? '')).join('')}</div>
      <div class="actions"><button class="btn" id="saveHome">Guardar cambios</button></div>
    </div>`;
  HOME_FIELDS.filter(f=>f.t==='image').forEach(wireImage);
  $('#saveHome').onclick = async () => {
    const out = {};
    HOME_FIELDS.forEach(f => out[f.k] = $(`#f_${f.k}`).value);
    await saveSetting('home', out);
  };
}

/* ======================= MENÚ Y DESTACADOS ======================= */
async function renderNav(){
  const items = await getSetting('nav', []);
  const feat  = await getSetting('featured', {});
  const albums = await fetchAll('albums');
  const news   = await fetchAll('news');

  $('#view').innerHTML = `
    <div class="head"><div><h2>Menú y destacados</h2>
      <div class="sub">Los links de la barra de arriba y qué se muestra destacado en la portada</div></div>
      <button class="btn ghost" id="addItem">+ Link</button></div>
    <div id="navItems"></div>
    <div class="actions" style="justify-content:flex-start;margin-bottom:34px">
      <button class="btn" id="saveNav">Guardar menú</button></div>

    <div class="card">
      <h3 style="font-family:var(--serif);font-size:24px;font-weight:300;margin-bottom:18px">Destacado de la portada</h3>
      <div class="grid2">
        <div class="f"><label>Álbum destacado</label>
          <select id="featAlbum"><option value="">— ninguno —</option>
          ${albums.map(a=>`<option value="${a.id}"${feat.album_id===a.id?' selected':''}>${esc(a.title)} (${a.year})</option>`).join('')}</select></div>
        <div class="f"><label>Noticia destacada</label>
          <select id="featNews"><option value="">— ninguna —</option>
          ${news.map(n=>`<option value="${n.id}"${feat.news_id===n.id?' selected':''}>${esc(n.title)}</option>`).join('')}</select></div>
      </div>
      <div class="hint">Si elegís los dos, manda el álbum. Dejá ambos vacíos para ocultar la sección.</div>
      <div class="actions"><button class="btn" id="saveFeat">Guardar destacado</button></div>
    </div>`;

  let list = structuredClone(items);
  const paintNav = () => {
    $('#navItems').innerHTML = list.map((it,i) => `
      <div class="navit">
        <div class="top">
          <div><label>Texto</label><input value="${esc(it.label)}" data-l="${i}"></div>
          <div><label>Destino</label><input value="${esc(it.href)}" data-h="${i}" placeholder="#galeria"></div>
          <button class="btn danger" data-rm="${i}">Quitar</button>
        </div>
        ${it.label.toLowerCase().includes('galer')
          ? `<div class="hint" style="margin-top:12px">Este desplegable se arma solo con las categorías de la galería.</div>`
          : `<div class="kids">
              ${(it.children||[]).map((k,j)=>`
                <div class="kid">
                  <input value="${esc(k.label)}" data-kl="${i}.${j}" placeholder="Texto">
                  <input value="${esc(k.href)}" data-kh="${i}.${j}" placeholder="#destino">
                  <button class="btn danger" data-krm="${i}.${j}">×</button>
                </div>`).join('')}
              <button class="btn ghost" data-kadd="${i}" style="font-size:11px;padding:7px 13px">+ Subitem</button>
            </div>`}
      </div>`).join('') || `<div class="none">Sin links todavía.</div>`;

    $$('[data-l]').forEach(i=>i.oninput=()=>list[+i.dataset.l].label=i.value);
    $$('[data-h]').forEach(i=>i.oninput=()=>list[+i.dataset.h].href=i.value);
    $$('[data-kl]').forEach(i=>i.oninput=()=>{const[a,b]=i.dataset.kl.split('.');list[+a].children[+b].label=i.value});
    $$('[data-kh]').forEach(i=>i.oninput=()=>{const[a,b]=i.dataset.kh.split('.');list[+a].children[+b].href=i.value});
    $$('[data-rm]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.rm,1);paintNav()});
    $$('[data-krm]').forEach(b=>b.onclick=()=>{const[a,c]=b.dataset.krm.split('.');list[+a].children.splice(+c,1);paintNav()});
    $$('[data-kadd]').forEach(b=>b.onclick=()=>{
      const it = list[+b.dataset.kadd]; (it.children ||= []).push({label:'Nuevo',href:'#'}); paintNav();
    });
  };
  paintNav();

  $('#addItem').onclick = () => { list.push({label:'Nuevo', href:'#', children:[]}); paintNav(); };
  $('#saveNav').onclick = () => saveSetting('nav', list);
  $('#saveFeat').onclick = () => saveSetting('featured', {
    album_id: $('#featAlbum').value || null,
    news_id:  $('#featNews').value  || null,
  });
}
