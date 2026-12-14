import { configured, loadSite } from './db.js';

const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nl = s => esc(s).replace(/\n/g,'<br>');

const GRADS = ["linear-gradient(140deg,#f0c8d9,#c7799f)","linear-gradient(140deg,#d9c0e8,#8d6aa8)",
  "linear-gradient(140deg,#f6d9c4,#c48a6a)","linear-gradient(140deg,#c4dde8,#6a95a8)",
  "linear-gradient(140deg,#e8c4d4,#a86a84)","linear-gradient(140deg,#dfe8c4,#8fa86a)"];
const grad = s => GRADS[[...String(s)].reduce((a,c)=>a+c.charCodeAt(0),0)%GRADS.length];

let D = null, cat = null, year = null, kind = 'Todo', album = null, lbN = 0;

/* ======================= ARRANQUE ======================= */
addEventListener('unhandledrejection', e => {
  const b = $('#boot'); if (b) b.classList.add('gone');
  const s = $('#setup'); if (!s || !s.hidden) return;
  s.hidden = false;
  s.querySelector('h3').textContent = 'No se pudo iniciar el sitio';
  s.querySelector('p').innerHTML = esc(e.reason?.message || e.reason);
});

init();

async function init(){
  if (!configured){
    $('#boot').classList.add('gone');
    $('#setup').hidden = false;
    $('#heroSub').textContent = 'El archivo';
    return;
  }
  try {
    D = await loadSite();
  } catch (e) {
    $('#boot').classList.add('gone');
    $('#setup').hidden = false;
    $('#setup .setup h3').textContent = 'No se pudo cargar el contenido';
    $('#setup .setup p').innerHTML =
      `Revisá que hayas corrido <code>supabase/schema.sql</code> en el SQL Editor.<br><br>
       <span style="font-size:12.5px;opacity:.7">${esc(e.message || e)}</span>`;
    return;
  }
  $('#main').hidden = false;
  renderNav(); renderHero(); renderSettings(); renderFeatured();
  renderMusic(); renderFilms(); renderGallery(); renderNews(); buildSearch();
  wireChrome();
  requestAnimationFrame(()=>$('#boot').classList.add('gone'));
}

/* ======================= NAV ======================= */
const CAT_ORDER = ['Apariciones','Photoshoots','Candids','Revistas','Capturas'];
function galleryCats(){
  const hay = [...new Set(D.albums.map(a=>a.category))];
  return [...CAT_ORDER.filter(c=>hay.includes(c)), ...hay.filter(c=>!CAT_ORDER.includes(c))];
}

function renderNav(){
  const items = D.settings.nav || [];
  const half = Math.ceil(items.length/2);
  const build = list => list.map(it => {
    const kids = it.label.toLowerCase().includes('galer')
      ? galleryCats().map(c=>({label:c, href:'#galeria', cat:c}))
      : (it.children || []);
    return `<div class="nav-item">
      <a class="nav-link" href="${esc(it.href)}">${esc(it.label)}</a>
      <div class="drop">${kids.map(k=>
        `<a href="${esc(k.href)}"${k.cat?` data-cat="${esc(k.cat)}"`:''}>${esc(k.label)}</a>`).join('')}</div>
    </div>`;
  }).join('');

  $('#navLeft').innerHTML  = build(items.slice(0,half));
  $('#navRight').innerHTML = build(items.slice(half));
  $('#footLinks').innerHTML = items.map(it=>`<a href="${esc(it.href)}">${esc(it.label)}</a>`).join('');

  $('#mobile').innerHTML = items.map(it=>{
    const kids = it.label.toLowerCase().includes('galer')
      ? galleryCats().map(c=>({label:c, href:'#galeria', cat:c}))
      : (it.children || []);
    return `<a href="${esc(it.href)}">${esc(it.label)}</a>` + kids.map(k=>
      `<a class="sub" href="${esc(k.href)}"${k.cat?` data-cat="${esc(k.cat)}"`:''}>${esc(k.label)}</a>`).join('');
  }).join('');

  $$('[data-cat]').forEach(a => a.addEventListener('click', () => {
    cat = a.dataset.cat; year = null; closeAlbum(); renderGallery();
    $('#mobile').classList.remove('on');
  }));
}

/* ======================= HOME ======================= */
function renderHero(){
  const h = D.settings.home || {};
  $('#heroTitle').textContent = h.hero_title || 'PARIS';
  $('#heroSub').textContent   = h.hero_sub   || '';
  $('#heroTag').textContent   = h.hero_tag   || '';
  if (h.hero_image){
    const hero = $('#hero');
    hero.classList.remove('gradient');
    hero.style.backgroundImage = `url("${h.hero_image}")`;
  }
  document.title = `${h.hero_title || 'Paris'} — Archivo`;
}

function renderSettings(){
  const h = D.settings.home || {};
  $$('[data-s]').forEach(el => el.textContent = h[el.dataset.s] || '');
  $('#footNote').innerHTML = h.footer_note || '';
}

function renderFeatured(){
  const f = D.settings.featured || {};
  const a = f.album_id && D.albums.find(x=>x.id===f.album_id);
  const n = f.news_id  && D.news.find(x=>x.id===f.news_id);
  const pick = a || n;
  if (!pick) return;
  const img = a ? (a.cover_url || a.photos?.[0]?.url) : n.image_url;
  $('#destacado').hidden = false;
  $('#featured').innerHTML = `
    <div class="ph-img" style="background:${grad(pick.title)}">
      ${img ? `<img src="${esc(img)}" alt="${esc(pick.title)}">` : ''}
    </div>
    <div>
      <div class="tagline">${a ? 'Álbum destacado' : 'Noticia destacada'}</div>
      <h3>${esc(pick.title)}</h3>
      <p>${a ? `${esc(a.category)} · ${esc(a.date_label)} · ${a.photos.length} fotos`
             : nl(n.body)}</p>
      <a class="go" href="${a ? '#galeria' : '#noticias'}">${a ? 'Ver el álbum' : 'Leer la noticia'}</a>
    </div>`;
  if (a) $('#featured .go').addEventListener('click', () => {
    cat = a.category; year = a.year; renderGallery(); setTimeout(()=>openAlbum(a.id), 80);
  });
}

/* ======================= MÚSICA ======================= */
function renderMusic(){
  const albums  = D.music.filter(m=>m.kind==='album');
  const singles = D.music.filter(m=>m.kind==='single');

  $('#albums').innerHTML = albums.map(a=>`
    <div class="album">
      <div class="art" style="background:${grad(a.title)}">
        ${a.cover_url ? `<img src="${esc(a.cover_url)}" alt="${esc(a.title)}">`
                      : `<span>${esc(a.title)}</span>`}
      </div>
      <h3>${esc(a.title)}</h3>
      <div class="meta">${esc(a.year)}${a.label?` · ${esc(a.label)}`:''}</div>
      ${a.note?`<div class="note">${esc(a.note)}</div>`:''}
    </div>`).join('');

  $('#singles').hidden = !singles.length;
  $('#singlesList').innerHTML = singles.map(s=>`
    <div class="single">
      <div class="yr">${esc(s.year)}</div>
      <div class="ttl">${esc(s.title)}${s.featuring?` <em>— ${esc(s.featuring)}</em>`:''}</div>
      <div class="src">${esc(s.label)}</div>
    </div>`).join('');
}

/* ======================= FILMOGRAFÍA ======================= */
function renderFilms(){
  const kinds = ['Todo', ...new Set(D.films.map(f=>f.kind))];
  $('#filmFilters').innerHTML = kinds.map(k=>
    `<button class="pill ${k===kind?'on':''}" data-k="${esc(k)}">${esc(k)}</button>`).join('');
  $('#films').innerHTML = D.films.filter(f=>kind==='Todo'||f.kind===kind).map(f=>`
    <div class="film">
      <div class="yr">${f.year}</div><h4>${esc(f.title)}</h4>
      <div class="role">${esc(f.role)}</div><div class="kind">${esc(f.kind)}</div>
    </div>`).join('');
  $$('#filmFilters .pill').forEach(b=>b.onclick=()=>{kind=b.dataset.k;renderFilms()});
}

/* ======================= GALERÍA ======================= */
function renderGallery(){
  const cats = galleryCats();
  if (!cats.includes(cat)) cat = cats[0];
  $('#catFilters').innerHTML = cats.map(c=>
    `<button class="pill ${c===cat?'on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');

  const years = [...new Set(D.albums.filter(a=>a.category===cat).map(a=>a.year))].sort((a,b)=>b-a);
  if (!years.includes(year)) year = years[0];
  $('#yearRail').innerHTML = years.map(y=>
    `<button class="yrbtn ${y===year?'on':''}" data-y="${y}">${y}</button>`).join('');

  const evs = D.albums.filter(a=>a.category===cat && a.year===year);
  $('#eventGrid').innerHTML = evs.length ? evs.map(e=>{
    const cover = e.cover_url || e.photos?.[0]?.url;
    return `<div class="ev" data-id="${e.id}">
      <div class="ev-cover" style="background:${grad(e.title)}">
        ${cover ? `<img src="${esc(cover)}" alt="${esc(e.title)}" loading="lazy">`
                : `<div class="ph">${esc(e.title)}</div>`}
        <span class="count">${e.photos.length} fotos</span>
      </div>
      <h4>${esc(e.title)}</h4><div class="date">${esc(e.date_label)}</div></div>`;
  }).join('') : `<div class="empty" style="grid-column:1/-1">Todavía no hay álbumes en ${year ?? 'esta categoría'}.</div>`;

  $$('#catFilters .pill').forEach(b=>b.onclick=()=>{cat=b.dataset.c;year=null;closeAlbum();renderGallery()});
  $$('#yearRail .yrbtn').forEach(b=>b.onclick=()=>{year=+b.dataset.y;renderGallery()});
  $$('.ev').forEach(b=>b.onclick=()=>openAlbum(b.dataset.id));
}

function openAlbum(id){
  album = D.albums.find(a=>a.id===id);
  if (!album) return;
  $('#avTitle').textContent = album.title;
  $('#avMeta').textContent  = `${album.category} · ${album.date_label} · ${album.photos.length} fotos`;
  $('#avThumbs').innerHTML = album.photos.length
    ? album.photos.map((p,n)=>`<div class="thumb" data-n="${n}" style="background:${grad(album.title+n)}">
        <img src="${esc(p.url)}" alt="${esc(p.caption)}" loading="lazy"></div>`).join('')
    : `<div class="empty" style="grid-column:1/-1">Este álbum todavía no tiene fotos.</div>`;
  $$('#avThumbs .thumb').forEach(t=>t.onclick=()=>openLb(+t.dataset.n));
  $('#galBrowse').style.display = 'none';
  $('#albumView').classList.add('on');
  $('#galeria').scrollIntoView({behavior:'smooth'});
}
function closeAlbum(){ $('#galBrowse').style.display=''; $('#albumView').classList.remove('on'); }

/* lightbox */
function openLb(n){ if(!album?.photos.length) return; lbN=n; drawLb(); $('#lb').classList.add('on'); document.body.style.overflow='hidden'; }
function drawLb(){
  const t = album.photos.length;
  lbN = (lbN + t) % t;
  const p = album.photos[lbN];
  $('#lbStage').innerHTML = `<img src="${esc(p.url)}" alt="${esc(p.caption)}">`;
  $('#lbTitle').textContent = p.caption || album.title;
  $('#lbCount').textContent = `${album.date_label} · ${lbN+1} de ${t}`;
}

/* ======================= NOTICIAS ======================= */
function renderNews(){
  $('#news').innerHTML = D.news.map(n=>`
    <article class="art">
      ${n.image_url?`<div class="thumb-img"><img src="${esc(n.image_url)}" alt="" loading="lazy"></div>`:''}
      <div class="date">${esc(n.date_label)}</div>
      <h4>${esc(n.title)}</h4>
      <p>${nl(n.body)}</p>
      ${n.source?`<span class="src">${esc(n.source)}</span>`:''}
    </article>`).join('');
}

/* ======================= BUSCADOR ======================= */
let INDEX = [];
function buildSearch(){
  INDEX = [
    ...D.albums.map(a=>({t:a.title,k:`Galería · ${a.category} ${a.year}`,
      go:()=>{cat=a.category;year=a.year;renderGallery();setTimeout(()=>openAlbum(a.id),80)}})),
    ...D.films.map(f=>({t:f.title,k:`${f.kind} · ${f.year}`,go:()=>$('#filmografia').scrollIntoView({behavior:'smooth'})})),
    ...D.music.map(m=>({t:m.title,k:`${m.kind==='album'?'Álbum':'Single'} · ${m.year}`,go:()=>$('#musica').scrollIntoView({behavior:'smooth'})})),
    ...D.news.map(n=>({t:n.title,k:`Noticia · ${n.date_label}`,go:()=>$('#noticias').scrollIntoView({behavior:'smooth'})})),
  ];
}
function closeSearch(){
  $('#searchOv').classList.remove('on'); document.body.style.overflow='';
  $('#searchInput').value=''; $('#results').innerHTML='';
}

/* ======================= INTERACCIÓN ======================= */
function wireChrome(){
  $('#backBtn').onclick  = closeAlbum;
  $('#lbClose').onclick  = ()=>{$('#lb').classList.remove('on');document.body.style.overflow=''};
  $('#lbPrev').onclick   = ()=>{lbN--;drawLb()};
  $('#lbNext').onclick   = ()=>{lbN++;drawLb()};
  $('#lb').onclick       = e=>{ if(e.target.id==='lb') $('#lbClose').click(); };
  $('#burger').onclick   = ()=>$('#mobile').classList.toggle('on');
  $('#openSearch').onclick = ()=>{
    $('#searchOv').classList.add('on'); document.body.style.overflow='hidden';
    setTimeout(()=>$('#searchInput').focus(),60);
  };
  $('#searchInput').oninput = e=>{
    const q = e.target.value.trim().toLowerCase();
    if (q.length < 2){ $('#results').innerHTML=''; return; }
    const hits = INDEX.filter(x=>(x.t+' '+x.k).toLowerCase().includes(q)).slice(0,14);
    $('#results').innerHTML = hits.length
      ? hits.map((h,i)=>`<button class="res" data-i="${i}"><span>${esc(h.k)}</span><b>${esc(h.t)}</b></button>`).join('')
      : `<div class="empty">Sin resultados.</div>`;
    $$('.res').forEach(b=>b.onclick=()=>{closeSearch();hits[+b.dataset.i].go()});
  };
  addEventListener('keydown', e=>{
    if ($('#lb').classList.contains('on')){
      if (e.key==='Escape') $('#lbClose').click();
      if (e.key==='ArrowLeft'){ lbN--; drawLb(); }
      if (e.key==='ArrowRight'){ lbN++; drawLb(); }
    } else if ($('#searchOv').classList.contains('on') && e.key==='Escape') closeSearch();
  });
  const nav = $('#nav');
  addEventListener('scroll', ()=>nav.classList.toggle('solid', scrollY > innerHeight - 90), {passive:true});
}
