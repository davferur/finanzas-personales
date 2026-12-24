# Poner Finanzas en marcha
1. En Supabase, abre el proyecto que vas a usar. Si está pausado, pulsa **Restore project**.
2. **SQL Editor > New query**: pega `supabase/esquema.sql` y pulsa **Run**. No borra datos anteriores.
3. Copia la URL y la llave **publishable** (o `anon public`) y ponlas en `public/config.js`. Nunca la llave secreta.
4. Sube el contenido de esta carpeta al repositorio. `vercel.json` ya indica que se publica `public`.
5. Abre la app, crea tu cuenta y pon tu saldo real en cada cuenta.
6. En Supabase, **Authentication**: desactiva los registros nuevos. Así nadie más crea usuarios.
7. En Ajustes, crea un PIN nuevo de 6 números. El anterior quedó visible en el repositorio público.

El PIN solo bloquea la pantalla. Lo que protege tus datos es tu usuario y las reglas RLS.
