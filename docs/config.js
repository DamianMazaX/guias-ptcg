// Conexión con Supabase. La clave «publishable» (o «anon») es pública por diseño: quien protege los datos es la seguridad por filas de supabase/esquema.sql.
// NUNCA pongas aquí la clave «secret» ni «service_role». Vacío = la app guarda solo en el navegador.
export const NUBE = { url: 'https://vfsgexcjngbeqbkgviwh.supabase.co', clave: 'sb_publishable_l4GGGJtIos5HD_cBeLPKYw_R1A9s--h', dominio: 'example.com' };
