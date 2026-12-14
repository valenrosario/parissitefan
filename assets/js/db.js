/* La librería se carga de un CDN; si el primero falla, se prueba el segundo. */
let createClient;
for (const src of ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
                   'https://esm.sh/@supabase/supabase-js@2']){
  try { ({ createClient } = await import(src)); break; } catch (e) { console.warn('CDN falló:', src, e); }
}
if (!createClient) throw new Error('No se pudo cargar la librería de Supabase desde ningún CDN. ¿Hay un bloqueador de anuncios o una extensión bloqueando cdn.jsdelivr.net?');
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const sb = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth:{ persistSession:true, autoRefreshToken:true } })
  : null;

/* URL pública de un archivo del bucket `media` */
export const mediaUrl = path =>
  path?.startsWith('http') ? path : `${SUPABASE_URL}/storage/v1/object/public/media/${path}`;

/* Sube un archivo al bucket y devuelve su URL pública */
export async function upload(file, folder = 'misc'){
  const ext  = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const name = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const { error } = await sb.storage.from('media').upload(name, file, { cacheControl:'31536000', upsert:false });
  if (error) throw error;
  return mediaUrl(name);
}

/* Lee todo el contenido público del sitio de una sola vez */
export async function loadSite(){
  const [settings, news, albums, photos, music, films] = await Promise.all([
    sb.from('settings').select('*'),
    sb.from('news').select('*').order('sort').order('created_at',{ascending:false}),
    sb.from('albums').select('*').order('year',{ascending:false}).order('sort'),
    sb.from('photos').select('*').order('sort'),
    sb.from('music').select('*').order('sort'),
    sb.from('films').select('*').order('year',{ascending:false}).order('sort'),
  ]);
  const err = [settings,news,albums,photos,music,films].find(r => r.error);
  if (err) throw err.error;
  const S = {};
  settings.data.forEach(r => S[r.key] = r.value);
  const byAlbum = {};
  photos.data.forEach(p => (byAlbum[p.album_id] ||= []).push(p));
  albums.data.forEach(a => a.photos = byAlbum[a.id] || []);
  return { settings:S, news:news.data, albums:albums.data, music:music.data, films:films.data };
}
