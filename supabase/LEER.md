# Guía de instalación y orden de ejecución de la base de datos (Mercurio Web)

Esta carpeta contiene todo el SQL necesario para reconstruir desde cero la base de datos de **Mercurio Web** en cualquier proyecto Supabase (PostgreSQL).

---

## Opción 1 — Automática (recomendada con Supabase CLI)

Desde la carpeta `mercurio-web`:

```bash
supabase link --project-ref <TU_PROJECT_REF>
supabase db push
```

Supabase CLI ejecuta automáticamente los archivos de `migrations/` en orden numérico ascendente.

---

## Opción 2 — Manual (SQL Editor de Supabase)

Si vas a ejecutar los scripts a mano en **Supabase → SQL Editor**, corre los archivos de la carpeta `migrations/` **exactamente en este orden**:

### Fase 1 · Esquema base y tablas legadas (52 tablas)
1. `migrations/20261207184901_mercurio_web_base.sql` — Tabla `public.profiles` y función `has_mercurio_access()`.
2. `migrations/20261207184913_mercurio_legacy_compatibility.sql` — 47 tablas principales en `legacy.*`, RLS inicial y vista segura `legacy.web_users`.
3. `migrations/20261208015459_legacy_return_dispatch_tables.sql` — 5 tablas auxiliares (`descargue`, `destinatario_retorno`, `documento_devolucion`, `productos`, `retorno_fisicos`).

> **Nota:** `schema.sql` y `legacy-schema.sql` en la raíz de `supabase/` son archivos consolidados de referencia; si ejecutas las migraciones en orden, **no** necesitas ejecutar `schema.sql` ni `legacy-schema.sql` aparte.

### Fase 2 · Flujos operativos iniciales (RPCs)
4. `migrations/20261207192041_legacy_guide_workflows.sql` — `mercurio_ingresar_guia` y `mercurio_cambiar_estado_guia`.
5. `migrations/20261207192449_legacy_courier_loading.sql` — `mercurio_cargar_guia`.
6. `migrations/20261207192822_legacy_dashboard_summary.sql` — `mercurio_dashboard_legado`.
7. `migrations/20261207193256_tighten_legacy_dashboard_acl.sql` — Restricción de ejecución del resumen.
8. `migrations/20261208011621_legacy_delivery_proof.sql` — `mercurio_registrar_entrega`.
9. `migrations/20261208012948_legacy_distribution_fields.sql` — Documento y fecha obligatorios en distribución.
10. `migrations/20261208013529_legacy_distribution_return_timestamps.sql` — Ajuste de timestamps en devoluciones.

### Fase 3 · Seguridad, permisos y zona horaria
11. `migrations/20261208014018_restrict_legacy_credentials.sql` — Bloqueo de `legacy.tbl_usuarios` y `legacy.usuarios` (solo lectura segura vía `legacy.web_users`).
12. `migrations/20261208014210_restrict_public_function_execute.sql` — Revoca ejecución de funciones a `anon`.
13. `migrations/20261208024925_harden_privileges_and_timezone.sql` — Revoca acceso de `anon`, bloquea escritura directa en `principal`/`gestion`/`acciones`/`cargue` y fija zona horaria `America/Bogota`.

### Fase 4 · Módulos avanzados v1.0, RBAC y Storage
14. `migrations/20261208092729_legacy_bulk_distribution_and_indexes.sql` — `mercurio_distribucion_bloque` e índices en `gestion` y `acciones`.
15. `migrations/20261208094358_legacy_operational_reports.sql` — `mercurio_informe_operativo` e índices en `principal`.
16. `migrations/20261208100258_legacy_bulk_base_import.sql` — `mercurio_cargar_base_guias` (carga/actualización masiva CSV/Excel).
17. `migrations/20261208100840_legacy_auto_billing.sql` — `mercurio_preliquidar_factura` y `mercurio_generar_factura`.
18. `migrations/20261208101403_legacy_role_based_rls.sql` — RBAC por roles (`has_mercurio_role`) en tablas y funciones.
19. `migrations/20261208101657_legacy_auto_payroll.sql` — `mercurio_preliquidar_nomina` y `mercurio_generar_nomina`.
20. `migrations/20261208102140_legacy_pod_storage_bucket.sql` — Bucket privado `mercurio-pod` (5 MB, JPG/PNG/WebP/PDF) y políticas RLS de Storage.
21. `migrations/20261208103212_legacy_extra_reports.sql` — Informes adicionales (`sin_imagen`, `devoluciones_sin_motivo`, `telemercadeo`, `vencimientos`).
22. `migrations/20261208104436_legacy_web_user_management_and_seeds.sql` — `mercurio_listar_usuarios_web` y `mercurio_actualizar_acceso_usuario`.
23. `migrations/20261208105810_legacy_v1_engines_and_cleanup.sql` — `mercurio_aplicar_tarifa_guias` y `mercurio_zonificar_guias`.
24. `migrations/20261208121022_legacy_create_web_user_rpc.sql` — `mercurio_crear_usuario_web` (creación de usuarios web desde la app).
25. `migrations/20261208164357_legacy_seed_choco_municipalities.sql` — 30 municipios oficiales del Chocó con códigos DANE (`27001`–`27810`).
26. `migrations/20261208170200_legacy_seed_all_colombia_municipalities.sql` — Catálogo completo DIVIPOLA DANE de los 1.122 municipios de Colombia.
27. `migrations/20261208173915_widen_zona_cargue_multi_zone.sql` — Amplía `legacy.principal.zona_cargue` a `varchar(120)` y actualiza `mercurio_cargar_guia` y `mercurio_distribucion_bloque` para admitir múltiples zonas por cargue.
28. `migrations/20261208174926_relax_clientes_defaults.sql` — Convierte en opcionales con valores por defecto los 13 campos comerciales secundarios de `legacy.tbl_clientes`.
29. `migrations/20261208193401_courier_web_role_and_portal.sql` — Rol `mensajero` vinculado por `cod_mensa`, RLS aislado en `legacy.principal`, RPCs `mercurio_mis_entregas` y `mercurio_mensajero_registrar_gestion`, y `mensajero` en `mercurio_dashboard_legado`.
30. `migrations/20261208210119_lock_courier_after_return.sql` — Bloquea acciones del mensajero una vez registrada una `DEVOLUCION` hasta que oficina libere y reasigne la guía a `EN ZONA`.
31. `migrations/20261208210517_enable_realtime_principal.sql` — Habilita Supabase Realtime sobre `legacy.principal` para actualizaciones instantáneas en el portal del mensajero.
32. `migrations/20261208210935_retorno_fisicos_guia_text.sql` — Cambia `legacy.retorno_fisicos.guia` de `bigint` a `varchar(30)` para admitir guías alfanuméricas (ej. `MG12081196`).
33. `migrations/20261208213211_close_return_and_dispatch_rpcs.sql` — RPCs `mercurio_cerrar_retorno_fisico` (`RETORNO FISICO`) y `mercurio_despachar_lote` (`DESPACHADO`) para sincronizar guías con `principal`, `gestion` y `acciones`.
34. `migrations/20261209081436_facturar_orden_rpc.sql` — RPC `mercurio_facturar_orden` para generar la factura directa desde una remisión con sus productos y actualizar `tbl_ordenes.factura` (incluye corrección de columnas `valor`/`total` registrada en remoto como `20261209083955_fix_facturar_orden_columns`).
35. `migrations/20261209125106_payroll_count_retorno_fisico.sql` — Incluye el estado `RETORNO FISICO` en el contador de `devoluciones` de `mercurio_preliquidar_nomina`.
36. `migrations/20261209133554_payroll_courier_base_price_fallback.sql` — Aplica la regla en cascada en nómina (`valor_mensa` > `mensajero.precio` > `0`).
37. `migrations/20261209212546_telemercadeo_guia_text.sql` — Cambia `guia` a `varchar(30)` en `tbl_telemercadeo` y `tbl_telemercadeo_acciones` para admitir guías alfanuméricas.
38. `migrations/20261212185837_edit_and_delete_web_users.sql` — Agrega `full_name` a `mercurio_listar_usuarios_web` y crea `mercurio_editar_usuario_web` y `mercurio_eliminar_usuario_web` (con protección sobre cuentas `admin`).
39. `migrations/20261212205945_harden_rpcs_rls_and_indexes.sql` — Endurece las 6 RPCs operativas de escritura con `has_mercurio_role`, optimiza la política RLS `Mercurio access principal` con `(select ...)` (InitPlan), añade PK natural a `tbl_usuarios_permisos` y `tmp_nomina`, y elimina el índice sin uso `productos_nombre_cliente_idx`.
40. `migrations/20261221151000_seed_default_admin.sql` — Crea automáticamente (de forma idempotente) el usuario administrador inicial `admin@gmail.com` (contraseña `12345678`) con permisos `mercurio_access: true` y `mercurio_role: "admin"` tanto en `auth.users` como en `public.profiles`.
41. `migrations/20261221204500_email_config_and_rpc.sql` — Crea la tabla protegida `public.mercurio_email_config` y las RPCs de administrador `mercurio_get_email_config` / `mercurio_save_email_config` para gestionar el servicio de correo (**Brevo / Resend**) junto con la Edge Function `supabase/functions/mercurio-email/index.ts`.

---

## Pasos obligatorios después de ejecutar el SQL

1. **Exponer el esquema `legacy` en Data API:**
   - En Supabase: **Project Settings → API → Data API → Exposed schemas** → agrega `legacy` (junto a `public`).
2. **Usuario administrador inicial (automático):**
   - La migración `40` y `schema.sql` crean automáticamente el administrador inicial:
     - **Correo:** `admin@gmail.com`
     - **Contraseña:** `12345678`
     - **Rol:** `admin` (`mercurio_access: true`, `mercurio_role: "admin"`)
   - Si deseas otorgar permisos de administrador a otro correo creado manualmente, ejecuta en **SQL Editor**:
     ```sql
     update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
       || '{"mercurio_access": true, "mercurio_role": "admin"}'::jsonb
     where email = 'tu-correo@ejemplo.com';
     ```
   - A partir de ese momento puedes crear y administrar el resto de usuarios directamente desde la app en **Usuarios y permisos → + Nuevo usuario**.
3. **Configurar variables de entorno en la web (`.env.local` o proveedor de despliegue):**
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
