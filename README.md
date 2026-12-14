# Paris Hilton — Archivo

Sitio de fans: música, filmografía, noticias y galería de fotos por año y evento.
Una sola página estática, sin build ni dependencias.

## Deploy

Vercel → Import Git Repository → Framework Preset: **Other** → Build Command y Output Directory vacíos → Deploy.

## Cómo agregar fotos

Todo sale del array `GALERIA`, arriba del `<script>` en `index.html`. Cada entrada es un evento:

```js
{cat:"Apariciones", year:2025, date:"18 de diciembre", title:"TikTok Awards US 2025", fotos:[
  "https://tu-dominio/2025/tiktok/01.jpg",
  "https://tu-dominio/2025/tiktok/02.jpg"
]},
```

- `cat` — categoría: Apariciones, Photoshoots, Candids, Revistas, Capturas. Si ponés una nueva, aparece sola en los filtros y en el menú.
- `year` — define en qué año se agrupa.
- `fotos` — si queda vacío, el álbum se muestra igual con un placeholder.

Las otras secciones salen de los arrays `ALBUMES`, `SINGLES`, `FILMS` y `NEWS`, en el mismo lugar.

---

Sin afiliación oficial con Paris Hilton ni 11:11 Media. Los derechos de las fotografías pertenecen a sus respectivos autores.
