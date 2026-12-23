# Remotierra

Trabajos remotos que sí aceptan gente de tu país. Reúne ofertas de Himalayas y Jobicy, deja solo las que reciben personas de
Latinoamérica, muestra el sueldo en la moneda de cada país y encuentra las que no piden inglés.

## Cómo está armada

```
Himalayas y Jobicy  ──►  importador (Supabase)  ──►  base de datos  ◄──►  API propia  ◄──►  página
```

| Parte | Carpeta | Qué hace |
|---|---|---|
| Página | `app/`, `componentes/` | Next.js y Tailwind. Las páginas por país y área se arman solas y se renuevan cada hora. |
| API | `app/api/` | Busca empleos y guarda la lista de cada visitante. Solo la usa esta página. |
| Consultas | `lib/` | Conexión a la base, búsqueda en español, sueldos y filtros. |
| Base de datos | `supabase/migrations/` | Tablas, permisos y tareas automáticas. |
| Importador | `supabase/functions/importar-empleos/` | Trae y limpia las ofertas. Lo llama la propia base varias veces al día. |

La página entra a la base con el usuario `web_app`, que solo puede leer empleos y manejar las listas.

## Correrla en tu PC

Necesitas Node.js 22 o más nuevo y el archivo `.env.local` (mira `.env.example`).

```
npm install
npm run dev
```

Se abre en http://localhost:3000.

## Pruebas

```
npm test              # reglas del importador
npm run test:api      # la API contra la base (con npm run dev prendido)
npm run test:google   # la versión final como la ve Google (con npm run build y npm start -- -p 3100)
```

## Publicar cambios

La página está en https://remotierra.vercel.app (proyecto `remotierra` en Vercel). Para subir una versión nueva:

```
npx vercel deploy --prod
```

Para revisar que lo publicado funcione: `SITIO=https://remotierra.vercel.app npm run test:google`.

Las ofertas nuevas no necesitan publicación: llegan a la base y las páginas se renuevan solas cada hora.

## Variables

| Nombre | Para qué | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Conexión con la base | Sí |
| `SECRETO_LIMITES` | Contar intentos por visitante sin guardar su IP | Sí |
| `NEXT_PUBLIC_SITIO_URL` | Dirección de la página cuando tenga dominio propio, por ejemplo `https://remotierra.com` | No |
| `GOOGLE_VERIFICACION` | Código que da Google Search Console | No |

El importador también acepta `HIMALAYAS_API_KEY`, que va en Supabase (Edge Functions → Secrets). Es gratis y evita quedar
esperando cuando se acaba el cupo compartido.

## Reglas de las fuentes

- El botón para postularse usa el enlace que entrega la fuente, sin cambiarlo, y siempre se ve de dónde viene la oferta.
- Las ofertas no se reparten a otros sitios ni se marcan para Google Jobs (`JobPosting`). Himalayas lo prohíbe.
- Las páginas de cada oferta no se le ofrecen a Google; las de país, área y empresa sí.

## Mirar cómo va el importador

En Supabase, tabla `importaciones`: cada fila es una corrida, con cuántas ofertas trajo y el error si lo hubo. También puedes abrir
`/api/estado`: dice cuántos empleos hay y hace cuánto se actualizaron.
