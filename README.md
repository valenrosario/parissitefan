# Paris Hilton — Archivo

Sitio de fans con panel de administración: música, filmografía, noticias y una galería
organizada por categoría, año y evento.

- **Front-end** estático (HTML + CSS + JS, sin build ni dependencias que instalar).
- **Base de datos, login y almacenamiento de imágenes**: Supabase.
- **Hosting**: Vercel.

No hay funciones serverless. El sitio público lee con la clave anónima (solo lectura),
y el panel escribe recién después de iniciar sesión. Quién puede hacer qué lo decide
Supabase del lado del servidor con Row Level Security.

```
index.html              sitio público
admin.html              panel de administración
assets/css/site.css     estilos del sitio
assets/css/admin.css    estilos del panel
assets/js/config.js     ← acá van tus claves de Supabase
assets/js/db.js         cliente, subida de archivos y lectura del contenido
assets/js/site.js       render del sitio público
assets/js/admin.js      panel: ABM de todas las secciones
supabase/schema.sql     tablas, permisos, bucket y contenido inicial
```

---

## Puesta en marcha

### 1. Crear el proyecto en Supabase

Entrá a [supabase.com](https://supabase.com), creá un proyecto y esperá a que termine de
provisionarse (tarda un par de minutos).

### 2. Crear las tablas

Supabase → **SQL Editor** → **New query** → pegá todo el contenido de
`supabase/schema.sql` → **Run**.

Eso crea las tablas, las reglas de seguridad, el bucket `media` para las imágenes
y carga el contenido inicial (discografía, filmografía, noticias y los álbumes
de ejemplo de la galería).

### 3. Crear tu usuario y **cerrar el registro público**

Supabase → **Authentication** → **Users** → **Add user** → poné tu correo y una
contraseña, y marcá *Auto Confirm User*. Con eso entrás al panel.

> **Importante.** Después andá a **Authentication → Sign In / Providers → Email** y
> desactivá **Allow new users to sign up**.
>
> Las reglas de la base le dan permiso de escritura a cualquier usuario con sesión
> iniciada. Si dejás el registro abierto, cualquiera podría crearse una cuenta y
> editar el sitio. Con el registro cerrado, los únicos usuarios son los que creás
> vos a mano desde este panel.

### 4. Conectar el sitio

Supabase → **Project Settings** → **API**. Copiá *Project URL* y la clave *anon public*,
y pegalas en `assets/js/config.js`:

```js
export const SUPABASE_URL      = "https://xxxxxxxx.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOi...";
```

La clave anónima es pública a propósito: va en el navegador de cualquiera que entre al
sitio. No es un secreto y no pasa nada si queda en un repositorio público — solo
permite leer. Lo que protege la escritura es RLS más tu contraseña.

La que **nunca** va acá es la `service_role`.

### 5. Deploy en Vercel

Add New → Project → Import Git Repository → este repo.

| Campo | Valor |
|---|---|
| Framework Preset | Other |
| Build Command | *(vacío)* |
| Output Directory | *(vacío)* |

Deploy. Tarda unos segundos porque no compila nada.

---

## Usar el panel

Está en `/admin.html` (también hay un link discreto al pie del sitio).

| Sección | Qué hacés |
|---|---|
| **Noticias** | Crear, editar y borrar noticias, con imagen propia. |
| **Galería** | Crear álbumes por categoría y año. Dentro de cada uno: subir varias fotos a la vez arrastrándolas, reordenarlas arrastrando, ponerles epígrafe, elegir la portada y borrarlas. |
| **Música** | Álbumes y singles, con tapa, sello, año y descripción. |
| **Filmografía** | Películas, programas y documentales. |
| **Home** | Imagen de fondo y textos del hero, y los títulos y bajadas de cada sección. |
| **Menú y destacados** | Los links de la barra de arriba y sus desplegables, y qué álbum o noticia va destacado en la portada. |

Todo lo que guardás se ve en el sitio al recargar: no hace falta redeploy.

### Categorías de la galería

Vienen cinco: Apariciones, Photoshoots, Candids, Revistas y Capturas. Para agregar
una, en el formulario de álbum escribí el nombre en el campo *Nueva categoría*.
Aparece sola en los filtros del sitio y en el desplegable de Galería.

### Sobre las fotos

El bucket `media` tiene plan gratuito de 1 GB. Si la galería crece mucho, conviene
subir las fotos a otro lado y pegar las URLs en el campo correspondiente: el panel
acepta tanto archivos subidos como URLs externas.

---

Sitio de fans sin fines de lucro. Sin afiliación oficial con Paris Hilton ni 11:11 Media.
Los derechos de las fotografías pertenecen a sus respectivos autores.
