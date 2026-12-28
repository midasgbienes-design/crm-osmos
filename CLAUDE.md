# Osmos ERP · Guía para el código

- Idioma: todo el texto visible, nombres de tablas, columnas y funciones van en **español**.
- Stack: Next.js 15 con `output: "export"` (sitio estático para Hostinger), Tailwind, `@supabase/supabase-js`
  en el navegador. No hay servidor: nada de Server Actions, `cookies()`, middleware ni rutas dinámicas sin
  `generateStaticParams`. Las pantallas de detalle usan `?id=` (ej. `/cliente/?id=...`).
- La clave de Supabase se lee en tiempo de ejecución desde `public/config.js` (no se sube a git).
- La base de datos es la fuente de verdad: lógica de negocio en funciones SQL (`supabase/migrations`),
  permisos con RLS y `public.tiene_rol(...)`. Nunca usar la clave `service_role` en la app.
- Cambios de base de datos: crear un archivo nuevo en `supabase/migrations/` con prefijo de fecha
  (`AAAAMMDDhhmmss_descripcion.sql`); no editar migraciones ya aplicadas en producción.
- Módulos y pestañas se declaran en `src/lib/modulos.ts`; las pantallas genéricas salen de ahí.
  Pantallas propias viven en `src/app/(app)/<modulo>/...` y se enlazan con `ruta`.
- Colores y tipografía de Osmos: `tailwind.config.ts` (navy #00246A, turquesa #0093A5, amarillo #D3D200;
  Michroma para títulos, Barlow para texto).
- Antes de subir: `npm run build` debe pasar.
- Agua: límites en `parametros_agua` (editables); la evaluación vive en SQL (`evaluar_agua`) y se repite en
  `src/lib/agua.ts` solo para mostrarla mientras se escribe: si cambia una, cambie la otra. El prediseño del
  sistema está en `src/lib/tratamiento.ts` y siempre se rotula como prediseño a confirmar por un técnico.
- Campo sin señal: `src/lib/campo.ts` guarda ruta, borradores y cola en IndexedDB; `completar_visita` usa
  `clave_local` para no duplicar. `public/sw.js` va primero a la red y nunca guarda datos de Supabase.
- Portal del cliente: `/portal/#clave`, sin sesión. Un visitante solo puede llamar `portal_cliente` y
  `portal_solicitar`; toda función nueva debe revocarse de `anon` de forma explícita.
- Fotos, firmas e informes de laboratorio van al bucket PRIVADO `servicio` (enlaces firmados de 1 hora).
