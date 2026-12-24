# Finanzas David
App de finanzas con dos ámbitos: `PubliFuturo` (se muestra como Empresa) y `Personal`. Los canales finanzas-empresa y finanzas-personal de david-hq escriben en la misma base.
- `src/engine.js`: cálculos puros. Todo cambio aquí lleva prueba en `test/`.
- `src/store.js`: copia local, cola sin conexión y Supabase. `src/app.jsx`: interfaz. `supabase/esquema.sql`: base, se puede repetir.
- `npm install`, `npm test`, `npm run build`. Se publica la carpeta `public/`; no edites `public/index.html` a mano.
- Fechas siempre locales (`iso()`), nunca `toISOString()`.
- Un pago está hecho si existe su movimiento. Las transferencias nunca son ingreso ni gasto.
- Solo llave publicable en `public/config.js`.
