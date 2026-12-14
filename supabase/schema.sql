-- ============================================================
--  Paris Hilton — Archivo · esquema completo
--  Pegá TODO este archivo en Supabase → SQL Editor → Run.
--  Crea las tablas, las reglas de seguridad, el bucket de
--  imágenes y carga el contenido inicial.
-- ============================================================

-- ---------- TABLAS ----------

create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

create table if not exists news (
  id         uuid primary key default gen_random_uuid(),
  date_label text not null default '',
  title      text not null default '',
  body       text not null default '',
  source     text not null default '',
  image_url  text,
  sort       int  not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists albums (
  id         uuid primary key default gen_random_uuid(),
  category   text not null default 'Apariciones',
  year       int  not null default extract(year from now()),
  date_label text not null default '',
  title      text not null default '',
  cover_url  text,
  sort       int  not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists photos (
  id       uuid primary key default gen_random_uuid(),
  album_id uuid not null references albums(id) on delete cascade,
  url      text not null,
  caption  text not null default '',
  sort     int  not null default 0
);
create index if not exists photos_album_idx on photos(album_id, sort);

create table if not exists music (
  id        uuid primary key default gen_random_uuid(),
  kind      text not null default 'album',   -- 'album' | 'single'
  title     text not null default '',
  year      text not null default '',
  label     text not null default '',
  note      text not null default '',
  featuring text not null default '',
  cover_url text,
  sort      int  not null default 0
);

create table if not exists films (
  id    uuid primary key default gen_random_uuid(),
  year  int  not null default 2000,
  title text not null default '',
  role  text not null default '',
  kind  text not null default 'Cine',        -- Cine | Televisión | Documental
  sort  int  not null default 0
);

-- ---------- SEGURIDAD (RLS) ----------
-- Cualquiera puede leer. Solo una sesión iniciada puede escribir.

do $$
declare t text;
begin
  foreach t in array array['settings','news','albums','photos','music','films'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "lectura publica" on %I', t);
    execute format('drop policy if exists "escritura autenticada" on %I', t);
    execute format('create policy "lectura publica" on %I for select using (true)', t);
    execute format('create policy "escritura autenticada" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- PERMISOS DE TABLA ----------
-- RLS decide qué filas se ven; estos GRANT dan permiso sobre la tabla.

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- ---------- BUCKET DE IMÁGENES ----------

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media lectura publica" on storage.objects;
drop policy if exists "media escritura autenticada" on storage.objects;

create policy "media lectura publica" on storage.objects
  for select using (bucket_id = 'media');

create policy "media escritura autenticada" on storage.objects
  for all to authenticated
  using (bucket_id = 'media') with check (bucket_id = 'media');

-- ============================================================
--  CONTENIDO INICIAL
-- ============================================================

insert into settings (key, value) values
('home', '{
  "hero_title":"PARIS",
  "hero_sub":"El archivo · 1981 — hoy",
  "hero_tag":"That''s hot.",
  "hero_image":"",
  "music_eyebrow":"Discografía",
  "music_title":"Música",
  "music_intro":"Dos álbumes de estudio separados por dieciocho años, un disco de remixes y una lista larga de singles y colaboraciones en la pista de baile.",
  "films_eyebrow":"En pantalla",
  "films_title":"Filmografía",
  "films_intro":"De The Simple Life al terror, el reality y el documental: dos décadas de apariciones en cine y televisión.",
  "gallery_eyebrow":"Archivo fotográfico",
  "gallery_title":"Galería",
  "gallery_intro":"Organizada por categoría, año y evento. Entrá a cualquier álbum para ver las fotos en grande.",
  "news_eyebrow":"Al día",
  "news_title":"Últimas noticias",
  "footer_note":"Sitio de fans sin fines de lucro. Sin afiliación oficial con Paris Hilton ni 11:11 Media.<br>Los derechos de las fotografías pertenecen a sus respectivos autores."
}'::jsonb)
on conflict (key) do nothing;

insert into settings (key, value) values
('nav', '[
  {"label":"Música","href":"#musica","children":[
    {"label":"Álbumes","href":"#musica"},
    {"label":"Singles","href":"#singles"}]},
  {"label":"Filmografía","href":"#filmografia","children":[
    {"label":"Cine","href":"#filmografia"},
    {"label":"Televisión","href":"#filmografia"},
    {"label":"Documentales","href":"#filmografia"}]},
  {"label":"Galería","href":"#galeria","children":[]},
  {"label":"Noticias","href":"#noticias","children":[
    {"label":"Últimas","href":"#noticias"}]}
]'::jsonb)
on conflict (key) do nothing;

insert into settings (key, value) values
('featured', '{"album_id":null,"news_id":null}'::jsonb)
on conflict (key) do nothing;

-- ---------- Música ----------
insert into music (kind,title,year,label,note,featuring,sort)
select * from (values
('album','Paris','2006','Warner Bros. / Heiress','Su debut. Incluye «Stars Are Blind», «Turn It Up» y «Nothing in This World».','',1),
('album','Infinite Icon','2024','11:11 Media','Dieciocho años después. Debutó en el puesto 38 del Billboard 200.','',2),
('album','Infinite Icon: The Remixes','2025','11:11 Media','Dieciocho pistas remixadas, publicadas el 30 de mayo de 2025.','',3),
('album','Live from the Hollywood Palladium','2026','En vivo','Registro del show de Infinite Icon en el Hollywood Palladium.','',4),
('single','Stars Are Blind','2006','Paris','','',1),
('single','Turn It Up','2006','Paris','','',2),
('single','Nothing in This World','2006','Paris','','',3),
('single','B.F.A. (Best Friend''s Ass)','2019','Single','','Dimitri Vegas & Like Mike con Paris Hilton',4),
('single','Lone Wolves','2019','Single','','Mattn con Paris Hilton',5),
('single','Melting','2021','Single','','Electric Polar Bears con Paris Hilton',6),
('single','Hot One','2023','Infinite Icon','','',7),
('single','Fame Won''t Love You','2024','Reasonable Woman','','Sia con Paris Hilton',8),
('single','I''m Free','2024','Infinite Icon','','con Rina Sawayama',9),
('single','Chasin''','2024','Infinite Icon','','con Meghan Trainor',10),
('single','BBA','2024','Infinite Icon','','con Megan Thee Stallion',11)
) as v where not exists (select 1 from music);

-- ---------- Filmografía ----------
insert into films (year,title,role,kind,sort)
select * from (values
(2026,'PAW Patrol: The Dino Movie','Voz','Cine',1),
(2026,'Infinite Icon: A Visual Memoir','Ella misma · productora ejecutiva','Documental',2),
(2025,'Paris & Pups','Ella misma · productora','Televisión',3),
(2025,'Rainbow High: Shine Brighter Together','Voz','Televisión',4),
(2022,'Rainbow High','Voz','Televisión',5),
(2021,'Cooking with Paris','Conductora','Televisión',6),
(2021,'Paris in Love','Ella misma · productora ejecutiva','Televisión',7),
(2020,'This Is Paris','Documental sobre su propia vida','Documental',8),
(2018,'The American Meme','Ella misma','Documental',9),
(2011,'The World According to Paris','Ella misma · productora ejecutiva','Televisión',10),
(2008,'Paris Hilton''s My New BFF','Conductora','Televisión',11),
(2008,'Paris, Not France','Documental','Documental',12),
(2008,'Repo! The Genetic Opera','Amber Sweet','Cine',13),
(2008,'The Hottie and the Nottie','Cristabel Abbott','Cine',14),
(2006,'Bottoms Up','Lisa Mancini','Cine',15),
(2006,'National Lampoon''s Pledge This!','Victoria English','Cine',16),
(2005,'House of Wax','Paige Edwards','Cine',17),
(2005,'Nine Lives','Holly','Cine',18),
(2003,'The Simple Life','Ella misma · junto a Nicole Richie','Televisión',19)
) as v where not exists (select 1 from films);

-- ---------- Noticias ----------
insert into news (date_label,title,body,source,sort)
select * from (values
('14 de diciembre de 2026','Pide al Congreso proteger a las víctimas de deepfakes','Hilton volvió a reclamar en Washington que se apruebe la ley bipartidista DEFIANCE Act, que daría recurso legal a las víctimas de imágenes sexuales generadas con inteligencia artificial.','Reality Tea',1),
('9 de diciembre de 2026','Una fortuna de mil millones construida sola','Su imperio —fragancias, licencias y 11:11 Media— alcanzó una valuación estimada de mil millones de dólares, levantada sin herencia familiar de por medio.','American Bazaar',2),
('8 de diciembre de 2026','Construye su propio imperio hotelero','Más de un siglo después de que su bisabuelo Conrad abriera su primer hotel, Paris anunció a sus más de 26 millones de seguidores que está levantando el suyo, sin haber heredado participación en la cadena que lleva su apellido.','Inc.',3),
('3 de diciembre de 2026','Human In Kind: 12 hoteles para 2030','La nueva compañía de hospitalidad que cofundó junto a Oliver Ripley y Chris Newman planea doce propiedades para 2030, con una estructura central de menos de diez personas apoyada en inteligencia artificial. La marca insignia, The Paris, abriría en 2028.','Skift',4),
('30 de mayo de 2025','Infinite Icon: The Remixes','Dieciocho pistas remixadas de su segundo álbum, con el costado más de pista de baile de un disco que ya venía inspirado en su carrera como DJ.','11:11 Media',5),
('6 de septiembre de 2024','Vuelve a las listas después de 18 años','Infinite Icon debutó en el puesto 38 del Billboard 200, su primer regreso a los rankings de álbumes desde su debut de 2006.','Billboard',6)
) as v where not exists (select 1 from news);

-- ---------- Álbumes de la galería ----------
insert into albums (category,year,date_label,title,sort)
select * from (values
('Apariciones',2026,'3 de diciembre','Presentación de Human In Kind',1),
('Apariciones',2026,'17 de febrero','Cumpleaños 45',2),
('Apariciones',2025,'18 de diciembre','TikTok Awards US 2025',1),
('Apariciones',2025,'5 de mayo','Met Gala 2025',2),
('Apariciones',2024,'6 de septiembre','Lanzamiento de Infinite Icon',1),
('Apariciones',2021,'11 de noviembre','Boda con Carter Reum',1),
('Apariciones',2005,'24 de abril','Estreno de House of Wax',1),
('Apariciones',2003,'2 de diciembre','Estreno de The Simple Life',1),
('Photoshoots',2024,'2024','Sesión Infinite Icon',1),
('Photoshoots',2006,'2006','Sesión del álbum Paris',1),
('Photoshoots',2004,'2004','Campaña del perfume Paris Hilton',1),
('Candids',2026,'Noviembre','En Los Ángeles',1),
('Candids',2004,'2004','Era Y2K · De compras en LA',1),
('Revistas',2026,'3 de diciembre','WSJ. Magazine',1),
('Revistas',2004,'2004','Portadas de la era Simple Life',1),
('Capturas',2026,'2026','Infinite Icon: A Visual Memoir',1),
('Capturas',2021,'2021','Cooking with Paris',1),
('Capturas',2020,'2020','This Is Paris',1),
('Capturas',2003,'2003','The Simple Life · Temporada 1',1)
) as v where not exists (select 1 from albums);
