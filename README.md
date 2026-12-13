# Mercurio Web

Nueva aplicación web en React + Vite para migrar Mercurio a Supabase.

## Inicio

1. Instala Node.js 20.19+ o 22.12+.
2. Ejecuta `npm install` y luego `npm run dev`.
3. Copia `.env.example` a `.env.local` y añade la URL de tu proyecto Supabase y su clave publicable.
4. Las migraciones `mercurio_web_base` y `mercurio_legacy_compatibility` ya están aplicadas al proyecto Supabase `mercurio` (`sgbsoulqzwimcrsqjjyv`). Para otro proyecto, aplica primero `supabase/schema.sql` y después `supabase/legacy-schema.sql`.
5. Para permitir acceso, asigna `mercurio_access: true` y `mercurio_role` en `app_metadata` mediante un proceso de administración de confianza. Nunca uses la clave secreta en el navegador.

## Estado de la migración

El estado detallado, con tareas verificadas, parciales, pendientes y bloqueadas, se mantiene en [`docs/estado-migracion.md`](docs/estado-migracion.md).

La pantalla inicial conecta el resumen a Supabase: cuenta guías, entregas, pendientes y novedades; muestra eventos de los últimos siete días y las cinco guías recientes. En el modo de vista previa, las cifras del tablero son de ejemplo.

Hay pantallas para clientes, agencias, mensajeros, zonificación, órdenes, despachos, telemercadeo, guías, facturas, informes y prueba de entrega. Varias son CRUD genéricos y no implementan todavía los flujos especializados del cliente Java. El ingreso, cambio básico de estado, cargue por mensajero y registro de prueba de entrega usan funciones transaccionales con historial y auditoría. Los registros de vista previa se guardan localmente; las conexiones a Supabase están protegidas por RLS y `mercurio_access`.

La conexión `mercurio` está activa. La última inspección del panel Data API, anterior a los ajustes recientes, mostró 39/62 tablas y 3/7 funciones; hay que volver a comprobar el panel tras las migraciones nuevas. En PostgreSQL se verificaron 52 tablas `legacy` con RLS; las ocho funciones de `public` permiten `EXECUTE` a `authenticated` y lo deniegan a `anon`. El linter mantiene cinco avisos para RPC `SECURITY DEFINER` usadas por la aplicación; esas funciones comprueban `mercurio_access` desde `app_metadata`. Falta validar los flujos con una sesión real: aún no se creó ni autorizó el primer usuario.

La migración `legacy_distribution_fields` ajusta las transiciones visibles en Distribución a los procedimientos encontrados en `dist/mercurio/lib/sql/sqlMercurio.sql`. Solicita documento y fecha para retenciones, faltantes y descargues aplicables, y registra esos atributos junto con historial/auditoría. La RPC desplegada fue verificada con `EXECUTE` para `authenticated` y sin ese permiso para `anon`.

La migración `restrict_legacy_credentials` revoca el acceso directo a `legacy.tbl_usuarios` y `legacy.usuarios`; solo `legacy.web_users` expone los campos de perfil necesarios. En Supabase se verificó que ninguno de los roles de la web puede leer las columnas `pass`, mientras la vista segura sigue siendo consultable por `authenticated`.

El repositorio disponible contiene `Mercurio.jar`, clases compiladas y definiciones MySQL, pero no los fuentes `.java`, la base de datos activa ni credenciales para iniciar sesión. La definición SQL de este directorio es un modelo nuevo de partida; no importa ni reemplaza automáticamente el esquema legado. La migración integral requiere recuperar los fuentes o documentar cada pantalla y regla del cliente Java, además de validar las tablas con el responsable de los datos.

El esquema `supabase/legacy-schema.sql` conserva las 47 tablas y 502 columnas del DDL principal, más cinco tablas auxiliares encontradas en el DDL histórico y referidas por procedimientos vigentes (`descargue`, `destinatario_retorno`, `documento_devolucion`, `productos`, `retorno_fisicos`): 52 tablas y 527 columnas. Todas tienen RLS. No se importaron datos ni contraseñas. La vista segura `legacy.web_users` omite el campo `pass`. Facturación consulta los 25 campos de `tbl_facturas` y edita sus 23 campos de negocio; también tiene captura del detalle original. Auditoría lee `acciones`. El esquema completo no implica que todas las relaciones estén expuestas en Data API ni que todos sus procedimientos estén migrados.

## Modo sin conexión

En una sesión autenticada, abre el indicador de conexión y selecciona **Activar y descargar datos**. Mercurio guardará en IndexedDB cifrado los recursos que la cuenta pueda leer por RLS; el cifrado usa una clave local del navegador y no solicita PIN. Sin internet, quien tenga acceso a ese navegador puede abrir la última cuenta autorizada en ese dispositivo. Los permisos locales corresponden al último rol sincronizado y pueden quedar desactualizados hasta volver a conectar. Las consultas y escrituras compatibles usan esa copia y la cola se envía al recuperar conexión. Los soportes del bucket privado `mercurio-pod` también se descargan durante la sincronización y las cargas offline quedan en la cola.

Las copias creadas por la versión anterior requieren su PIN una sola vez para convertir el caché sin perder datos ni cambios pendientes. Después de esa conversión el acceso queda sin PIN.

La aplicación es instalable como PWA en producción servida por HTTPS (localhost también es contexto seguro). En desarrollo, el service worker está desactivado. La copia queda asociada a una sola cuenta y conserva el rol permitido en la última sesión online hasta volver a autenticar.

Si una solicitud se interrumpe justo después de llegar a Supabase, la operación se detiene para revisión en vez de repetirse a ciegas. El panel muestra las operaciones detenidas y permite reintentarlas o marcarlas como aplicadas después de comprobar el estado en Mercurio/Supabase. Reintentar puede duplicar un cambio si ya se aplicó en el servidor. La idempotencia del servidor sigue pendiente; el modo offline no debe considerarse validado para producción hasta cerrar esa tarea y probar flujos desconectados por rol.


