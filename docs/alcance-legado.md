# Inventario inicial de Mercurio Java

Fuente del inventario: `dist/Mercurio.jar`, nombres de paquetes compilados y las etiquetas del menú Swing en `mercurio.FormularioPrincipal`. El paquete suma más de 1.400 clases en los flujos de negocio revisados; una etiqueta del menú no basta para inferir validaciones, permisos, automatizaciones o reglas de cada pantalla.

El DDL MySQL principal incluido declara 47 tablas. Otros cinco objetos de tabla aparecen en el DDL histórico y siguen referidos por procedimientos del archivo SQL principal; están incluidos como tablas auxiliares con RLS. El conjunto desplegado contiene 52 tablas. El archivo SQL contiene 288 procedimientos almacenados que implementan búsquedas, ingresos, cambios de estado, distribución, pendientes, informes, auditoría, facturación y administración. El esquema React/Supabase aún no reproduce esos procedimientos uno por uno.

Tablas detectadas: `acciones`, `actualizacion_terreno`, `cargue`, `gestion`, `mensajero`, `pistoleo`, `principal`, `reimprimir_guias`, `tbl_agencias`, `tbl_agencias_usuarios`, `tbl_automaticos`, `tbl_clientes`, `tbl_clientes_precios`, `tbl_clientes_tarifas`, `tbl_consecutivos`, `tbl_correo_automatico`, `tbl_costos_fijos`, `tbl_datos_empresa`, `tbl_facturas`, `tbl_facturas_detalle`, `tbl_motivos`, `tbl_municipios`, `tbl_municipios_homologacion`, `tbl_nomina`, `tbl_numeros_guias`, `tbl_ordenes`, `tbl_ordenes_productos`, `tbl_pistoleo_actualizaciones`, `tbl_sincronizacion_cali`, `tbl_telemercadeo`, `tbl_telemercadeo_acciones`, `tbl_usuarios`, `tbl_usuarios_permisos`, `tbl_variables`, `tbl_zonas`, `telecomcel`, `telecomcel2`, `tmp_bd`, `tmp_incongruencias`, `tmp_munizon`, `tmp_nomina`, `usuarios`, `zonificacion`, `tbl_despacho_destinatarios`, `tbl_despacho_pistoleo`, `tbl_despacho` y `tbl_cargue_planillado`.

Tablas auxiliares referidas por rutinas principales y definidas solo en `viejos/tablas.sql`: `descargue`, `destinatario_retorno`, `documento_devolucion`, `productos`, `retorno_fisicos`. Sus nombres y columnas se incorporaron al esquema; sus filas no se han cargado.

## Áreas y funciones encontradas

- **Ingreso y consulta:** ingreso de guías/órdenes, pistoleo, consulta rápida y avanzada, consulta por guía, remisión, orden, consecutivo, ID del destinatario y lotes.
- **Distribución:** recogida, verificación con y sin base de datos, cargue y planillado, liberación, retención, descargue, entregas, devoluciones, faltantes, despacho a agencias y clientes, cambio de estado individual y en bloque.
- **Administración:** agencias, clientes (datos, tarifas, precios), mensajeros, usuarios, permisos, motivos y correo automático.
- **Zonificación:** municipios, homologación, zonas, códigos postales, códigos postales ampliados y zonificación de direcciones.
- **Contabilidad:** facturación automática y manual, cuenta de cobro, nómina, costos fijos, caja menor y gastos.
- **Informes y control:** pendientes por mensajero, cliente, casillero, municipio y zona; distribución por fecha; cargues/descargues; ventas diarias; telemercadeo; auditoría, verificación, digitalización y novedades de devolución/entrega.
- **Servicio terminado:** carga y gestión de imágenes de entrega, conversión JPG a PDF e historial de devoluciones/actualizaciones en terreno.
- **Datos e integraciones:** ingresar, actualizar y cruzar bases, datos de pistoleo, exportación a Excel y conexiones auxiliares descritas en el menú.

El menú también etiqueta algunas funciones como “En desarrollo” u “Obsoleto”; deben marcarse como tales hasta confirmar si siguen en uso.

## Qué ya tiene el nuevo proyecto

El menú inicial de React agrupa esas áreas para darles un punto de entrada. Hay directorios CRUD conectados al esquema legado para clientes, tarifas, agencias, mensajeros, municipios, zonas, configuración, órdenes, productos, despachos, destinatarios y telemercadeo. También hay pantallas de planillado de cargue y devolución física con documentos, productos, cajas y guías; además de ingreso/consulta de guías, seguimiento, distribución, prueba de entrega, facturas manuales, informes básicos, usuarios legados y resumen operativo. Estas pantallas cubren tablas y algunos flujos, pero no equivalen a todos los formularios ni reglas del Java. La vista previa conserva datos locales en el navegador. El esquema PostgreSQL nuevo también incluye mensajeros, municipios, zonas, rutas y facturación.

### Correspondencia inicial entre módulos y tablas Java

| Módulo | Tablas legado observadas |
|---|---|
| Guías y envíos | `principal`, `gestion`, `tbl_numeros_guias`, `tbl_ordenes`, `tbl_ordenes_productos`, `reimprimir_guias` |
| Distribución, cargues y despachos | `cargue`, `gestion`, `pistoleo`, `tbl_despacho`, `tbl_despacho_destinatarios`, `tbl_despacho_pistoleo`, `tbl_cargue_planillado` |
| Clientes y tarifas | `tbl_clientes`, `tbl_clientes_precios`, `tbl_clientes_tarifas`, `tbl_automaticos`, `tbl_correo_automatico` |
| Agencias y personal | `tbl_agencias`, `tbl_agencias_usuarios`, `mensajero`, `tbl_usuarios`, `tbl_usuarios_permisos` |
| Zonas y municipios | `tbl_municipios`, `tbl_municipios_homologacion`, `tbl_zonas`, `zonificacion`, `tmp_munizon` |
| Contabilidad | `tbl_facturas`, `tbl_facturas_detalle`, `tbl_nomina`, `tmp_nomina`, `tbl_costos_fijos` |
| Auditoría y actividad | `acciones`, `gestion`, `tbl_pistoleo_actualizaciones`, `actualizacion_terreno` |
| Integraciones y temporales | `telecomcel`, `telecomcel2`, `tbl_sincronizacion_cali`, `tmp_bd`, `tmp_incongruencias` y demás tablas `tmp_*` |

La tabla completa de columnas está en [`atributos-legado.md`](atributos-legado.md). La asociación por módulo es una primera lectura de nombres y procedimientos SQL; debe contrastarse con pantallas y permisos del sistema original antes de cerrar la equivalencia funcional.

La migración aún no cubre la operación completa del Java. Los valores del tablero en vista previa siguen siendo de demostración. No se ha importado una base real ni se han validado reportes o permisos por agencia.

## Trabajo para completar la migración

1. Recuperar las fuentes Java y la base MySQL completa con un respaldo verificable, o documentar cada formulario y sus roles con un usuario autorizado.
2. Levantar matriz de módulos, campos, estados, reglas, informes, integraciones, archivos y permisos; separar lo vigente de lo obsoleto.
3. Diseñar equivalencias MySQL → PostgreSQL y un proceso repetible de carga, validación de conteos, relaciones y totales.
4. Implementar módulos web por flujo vertical, empezando por ingreso de guías, trazabilidad y distribución; después gestión, facturación, informes e integraciones.
5. Configurar Auth, alta administrativa de personal y permisos efectivos por agencia; probar RLS en un proyecto Supabase de desarrollo.
6. Comparar resultados funcionales y financieros con Mercurio Java antes de planificar el corte.

Estado de conexión (2026-12-07): el proyecto Supabase `mercurio` (`sgbsoulqzwimcrsqjjyv`) respondió como `ACTIVE_HEALTHY`. Se inspeccionó y confirmó que inicialmente no tenía tablas públicas ni migraciones. Después se aplicaron las migraciones del proyecto; ahora hay 52 tablas `legacy`, todas con RLS, y 527 columnas de tablas (más cuatro columnas de la vista segura). Las 47 tablas/502 columnas del DDL principal coinciden exactamente con el esquema; las cinco tablas auxiliares coinciden en nombre/columnas con el DDL histórico que usan procedimientos del SQL principal. No se importaron datos. `legacy` quedó expuesto en la Data API con un conjunto acotado de tablas para las pantallas actuales. La migración [`migrations/20261208014018_restrict_legacy_credentials.sql`](../supabase/migrations/20261208014018_restrict_legacy_credentials.sql) revocó todo acceso directo a `tbl_usuarios` y `usuarios`, permitió solo las columnas públicas de perfil y dejó la vista `legacy.web_users` como lectura segura; se comprobó que los roles web no pueden leer las columnas `pass`. Falta crear y autorizar el primer usuario.

El flujo de ingreso y cambio básico de estado usa RPC transaccionales en [`migrations/20261207192041_legacy_guide_workflows.sql`](../supabase/migrations/20261207192041_legacy_guide_workflows.sql), con controles de `mercurio_access`, historial en `gestion` y auditoría en `acciones`; la UI usa `legacy.principal`. El cargue por mensajero usa [`migrations/20261207192449_legacy_courier_loading.sql`](../supabase/migrations/20261207192449_legacy_courier_loading.sql). La prueba de entrega se centralizó en [`migrations/20261208011621_legacy_delivery_proof.sql`](../supabase/migrations/20261208011621_legacy_delivery_proof.sql): restringe los estados a entrega efectiva o bajo puerta y registra cambios en historial y auditoría. Distribución se ajustó con [`migrations/20261208012948_legacy_distribution_fields.sql`](../supabase/migrations/20261208012948_legacy_distribution_fields.sql) y su corrección [`migrations/20261208013529_legacy_distribution_return_timestamps.sql`](../supabase/migrations/20261208013529_legacy_distribution_return_timestamps.sql) para aplicar transiciones observadas, exigir documento/fecha y preservar timestamps que el Java original no modificaba. La migración [`migrations/20261208014210_restrict_public_function_execute.sql`](../supabase/migrations/20261208014210_restrict_public_function_execute.sql) dejó las ocho funciones `public` ejecutables por `authenticated` y no por `anon`. El linter aún advierte sobre cinco RPC `SECURITY DEFINER`; cada una comprueba el claim protegido `app_metadata.mercurio_access`. La última inspección del panel Data API mostró 39/62 tablas antes de estos ajustes de permisos. Estas comprobaciones no equivalen a validar la aplicación mediante una sesión Auth real.

La migración funcional completa sigue pendiente: el esquema preserva las 52 tablas (47 principales más cinco auxiliares) y 527 atributos de tablas, pero no reproduce los 288 procedimientos MySQL ni todos los formularios, informes, permisos e integraciones del Java. Órdenes y telemercadeo son CRUD genéricos; el directorio de despachos también sigue parcial. Planillado y devolución física ya tienen pantallas iniciales de escaneo, documentos y cajas, pendientes de validación con una sesión y datos reales. Falta reproducir facturación por remisión, documentos de descargue, despacho completo y los informes especializados; el informe actual solo filtra por estado. Prueba de entrega y Distribución registran cambios mediante RPC con historial/auditoría, pero faltan todos los flujos de servicio terminado, devoluciones y movimientos en bloque. Tampoco hay credenciales del servidor legado en el repositorio; su configuración solo señala la IP `192.168.1.253`. No se han importado filas de producción ni hay usuario Supabase habilitado con `mercurio_access` para validar una sesión real. Facturación y auditoría usan tablas de `legacy`; falta validar esos endpoints con sesión web y cotejar todos los módulos, atributos, reglas y efectos secundarios con el Java. El tablero de tareas vigente está en [`estado-migracion.md`](estado-migracion.md).
