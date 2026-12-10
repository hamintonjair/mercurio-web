# Atributos del esquema Mercurio Java

Extraído de `dist/mercurio/lib/sql/sqlTablas.sql`. Se conservan los nombres y tipos MySQL; la conversión a PostgreSQL requiere revisar tipos, valores por defecto, colisiones y reglas de cada procedimiento. No contiene registros.

## `acciones`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `accion` | `varchar(70) DEFAULT NULL` |
| `guia` | `VARCHAR(20) DEFAULT '0'` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

## `actualizacion_terreno`

| Atributo | Tipo legado |
|---|---|
| `guia` | `VARCHAR(20) NOT NULL` |
| `cuscode` | `varchar(50) NOT NULL` |
| `ciudad` | `varchar(100) NOT NULL` |
| `fecha` | `date NOT NULL` |

## `cargue`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `cod_mensa` | `varchar(70) NOT NULL` |
| `nombre_mensa` | `varchar(70) DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |

## `gestion`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `guia` | `varchar(20) DEFAULT NULL` |
| `id_destinatario` | `varchar(70) DEFAULT NULL` |
| `estado` | `varchar(70) DEFAULT 'BASE DE DATOS'` |
| `motivo` | `varchar(70) DEFAULT 'N/A'` |
| `f_ingreso` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `f_estado` | `timestamp NULL DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT 'SIN ESPECIFICAR'` |
| `accion` | `varchar(70) DEFAULT 'SIN ESPECIFICAR'` |
| `cod_mensa` | `varchar(70) DEFAULT NULL` |

## `mensajero`

| Atributo | Tipo legado |
|---|---|
| `cedula` | `bigint(20) NOT NULL` |
| `cod_mensa` | `int(11) NOT NULL AUTO_INCREMENT` |
| `nombre` | `varchar(100) DEFAULT NULL` |
| `nombre1` | `varchar(50) NOT NULL` |
| `nombre2` | `varchar(50) DEFAULT NULL` |
| `apellido1` | `varchar(50) DEFAULT NULL` |
| `apellido2` | `varchar(50) DEFAULT NULL` |
| `zona1` | `varchar(70) DEFAULT NULL` |
| `zona2` | `varchar(70) DEFAULT NULL` |
| `zona3` | `varchar(70) DEFAULT NULL` |
| `direccion` | `varchar(70) DEFAULT NULL` |
| `ciudad` | `varchar(70) DEFAULT NULL` |
| `telefono1` | `varchar(70) DEFAULT NULL` |
| `telefono2` | `varchar(70) DEFAULT NULL` |
| `contacto` | `varchar(70) DEFAULT NULL` |
| `referencia` | `varchar(70) DEFAULT NULL` |
| `telefono3` | `varchar(70) DEFAULT NULL` |
| `precio` | `int(11) DEFAULT NULL` |
| `dias` | `bigint(20) DEFAULT '2'` |
| `reimpresion` | `bigint(20) DEFAULT '2'` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |
| `pueblo` | `varchar(1) NOT NULL DEFAULT 'n'` |
| `activo` | `varchar(1) NOT NULL DEFAULT 's'` |

## `pistoleo`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `guia` | `varchar(20) DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `cliente` | `varchar(70) DEFAULT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `documento` | `int(11) NOT NULL` |

## `principal`

| Atributo | Tipo legado |
|---|---|
| `guia` | `VARCHAR(20) NOT NULL` |
| `orden` | `varchar(70) CHARACTER SET utf8 DEFAULT 'SIN ORDEN'` |
| `remision` | `int(11) NOT NULL DEFAULT '0'` |
| `producto` | `varchar(70) DEFAULT 'SIN DATOS'` |
| `prioridad` | `varchar(20) DEFAULT NULL` |
| `cod_cliente` | `int(11) DEFAULT '0'` |
| `remitente` | `varchar(100) DEFAULT 'SIN NOMBRE'` |
| `destinatario` | `varchar(100) DEFAULT 'SIN NOMBRE'` |
| `telefono` | `varchar(70) DEFAULT 'SIN TELEFONO'` |
| `direccion` | `varchar(100) CHARACTER SET utf8 DEFAULT 'SIN DIRECCION'` |
| `newdirecci` | `varchar(100) DEFAULT NULL` |
| `ciudad` | `varchar(70) DEFAULT 'medellin / antioquia'` |
| `municipio` | `varchar(70) NOT NULL DEFAULT '0'` |
| `departamento` | `varchar(70) NOT NULL DEFAULT '0'` |
| `varia2` | `varchar(70) DEFAULT NULL` |
| `aux` | `varchar(70) DEFAULT NULL` |
| `consecutivo` | `varchar(70) DEFAULT '0'` |
| `descrip` | `varchar(70) DEFAULT NULL` |
| `id_destinatario` | `varchar(70) CHARACTER SET utf8 DEFAULT 'SIN ID'` |
| `estado` | `varchar(70) DEFAULT 'BASE DE DATOS'` |
| `doc_cargue` | `int(11) DEFAULT '0'` |
| `doc_descargue` | `int(11) DEFAULT '0'` |
| `f_descargue` | `timestamp NULL DEFAULT NULL` |
| `devolucion` | `varchar(70) DEFAULT 'N/A'` |
| `cod_mensa` | `int(11) DEFAULT '0'` |
| `mensajero` | `varchar(100) DEFAULT NULL` |
| `valor_cliente` | `int(11) DEFAULT '0'` |
| `valor_mensa` | `int(11) DEFAULT '0'` |
| `nomina` | `int(11) DEFAULT '0'` |
| `barrio` | `varchar(20) DEFAULT NULL` |
| `reimp1` | `varchar(20) DEFAULT NULL` |
| `reimp2` | `varchar(20) DEFAULT NULL` |
| `tipo` | `varchar(20) DEFAULT NULL` |
| `peso` | `int(11) NOT NULL DEFAULT '0'` |
| `x` | `int(11) NOT NULL DEFAULT '0'` |
| `y` | `int(11) NOT NULL DEFAULT '0'` |
| `z` | `int(11) NOT NULL DEFAULT '0'` |
| `facturacion` | `int(11) DEFAULT '0'` |
| `reimpresion` | `int(11) DEFAULT '0'` |
| `pendiente` | `varchar(70) DEFAULT NULL` |
| `comentario1` | `varchar(200) DEFAULT ''` |
| `comentario2` | `varchar(200) DEFAULT ''` |
| `comentario3` | `varchar(200) NOT NULL DEFAULT ''` |
| `comentario4` | `varchar(200) NOT NULL DEFAULT ''` |
| `comentario5` | `varchar(200) NOT NULL DEFAULT ''` |
| `comentario6` | `varchar(200) NOT NULL DEFAULT ''` |
| `imagen` | `varchar(200) DEFAULT NULL` |
| `imagen2` | `varchar(200) DEFAULT NULL` |
| `f_cargue` | `timestamp NULL DEFAULT NULL` |
| `f_liberacion` | `timestamp NULL DEFAULT NULL` |
| `f_verificacion` | `timestamp NULL DEFAULT NULL` |
| `f_retorno` | `timestamp NULL DEFAULT NULL` |
| `estado_ant` | `varchar(70) DEFAULT NULL` |
| `fecham` | `date DEFAULT '0000-01-01'` |
| `fechaingreso` | `date` |
| `codigo_dane` | `varchar(10) NOT NULL DEFAULT '00000'` |
| `zona` | `varchar(30) DEFAULT '0'` |
| `zona_cargue` | `varchar(10) CHARACTER SET utf8 DEFAULT '0'` |
| `zona_descargue` | `varchar(20) NOT NULL DEFAULT '0'` |
| `fechaentrega` | `date DEFAULT NULL` |

## `reimprimir_guias`

| Atributo | Tipo legado |
|---|---|
| `id` | `BIGINT NOT NULL AUTO_INCREMENT` |
| `guia` | `varchar(20) NOT NULL` |
| `usuario` | `varchar(70) CHARACTER SET utf8 NOT NULL` |
| `tanda` | `int(11) NOT NULL` |
| `hoja` | `int(11) NOT NULL` |

## `tbl_agencias`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `nombre` | `varchar(100) NOT NULL` |
| `descripcion` | `varchar(500) NOT NULL` |

## `tbl_agencias_usuarios`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(70) NOT NULL` |
| `agencia` | `int(11) NOT NULL` |

## `tbl_automaticos`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `cliente` | `varchar(20) NOT NULL` |
| `mail` | `varchar(200) NOT NULL` |

## `tbl_clientes`

| Atributo | Tipo legado |
|---|---|
| `codigo_cliente` | `int(11) NOT NULL AUTO_INCREMENT` |
| `nit` | `varchar(50) NOT NULL` |
| `razon_social` | `varchar(100) NOT NULL` |
| `direccion` | `varchar(100) NOT NULL` |
| `municipio` | `varchar(100) NOT NULL` |
| `barrio` | `varchar(100) NOT NULL` |
| `telefono` | `varchar(100) NOT NULL` |
| `representante` | `varchar(100) NOT NULL` |
| `tiempo_pago` | `int(11) NOT NULL` |
| `forma_pago` | `varchar(20) NOT NULL` |
| `facturacion` | `varchar(20) NOT NULL` |
| `cedula_representante` | `varchar(20) NOT NULL` |
| `nombre_contacto` | `varchar(100) NOT NULL` |
| `cargo_contacto` | `varchar(100) NOT NULL` |
| `telefono_contacto` | `varchar(20) NOT NULL` |
| `mail_contacto` | `varchar(100) NOT NULL` |
| `mails` | `varchar(500) NOT NULL` |
| `fecha_creacion` | `date NOT NULL` |
| `codigo_aliado` | `int(11) NOT NULL DEFAULT '0'` |

## `tbl_clientes_precios`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `codigo_cliente` | `int(11) NOT NULL` |
| `numero` | `tinyint(4) NOT NULL` |
| `nombre` | `varchar(100) NOT NULL` |
| `precio` | `int(11) NOT NULL` |

## `tbl_clientes_tarifas`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `cliente` | `int(11) NOT NULL DEFAULT '0'` |
| `nombre` | `varchar(100) NOT NULL` |
| `valor1` | `int(11) NOT NULL DEFAULT '0'` |
| `valor2` | `int(11) NOT NULL DEFAULT '0'` |
| `valor3` | `int(11) NOT NULL DEFAULT '0'` |
| `descripcion` | `varchar(500) NOT NULL DEFAULT '-'` |
| `dias1` | `int(11) NOT NULL DEFAULT '0'` |
| `dias2` | `int(11) NOT NULL DEFAULT '0'` |
| `dias3` | `int(11) NOT NULL DEFAULT '0'` |
| `adicional1` | `int(11) NOT NULL` |
| `adicional2` | `int(11) NOT NULL` |
| `adicional3` | `int(11) NOT NULL` |
| `kilo1` | `int(11) NOT NULL` |
| `kilo2` | `int(11) NOT NULL` |
| `kilo3` | `int(11) NOT NULL` |
| `kilo_adicional1` | `int(11) NOT NULL` |
| `kilo_adicional2` | `int(11) NOT NULL` |
| `kilo_adicional3` | `int(11) NOT NULL` |

## `tbl_consecutivos`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `guia_inicial` | `VARCHAR(20) NOT NULL` |
| `guia_final` | `VARCHAR(20) NOT NULL` |
| `usuario` | `varchar(100) NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

## `tbl_correo_automatico`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `cliente` | `int(11) NOT NULL` |
| `correo` | `varchar(100) NOT NULL` |
| `dias` | `int(11) NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

## `tbl_costos_fijos`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `cod_mensa` | `int(11) NOT NULL DEFAULT '0'` |
| `valor` | `int(11) NOT NULL DEFAULT '0'` |
| `porcentaje` | `int(11) NOT NULL DEFAULT '0'` |
| `nombre` | `varchar(100) NOT NULL DEFAULT '0'` |

## `tbl_datos_empresa`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL` |
| `campo` | `varchar(20) NOT NULL` |
| `valor` | `varchar(500) NOT NULL` |

## `tbl_facturas`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `id_cliente` | `int(11) NOT NULL DEFAULT '0'` |
| `cliente` | `varchar(200) NOT NULL DEFAULT '0'` |
| `nit` | `varchar(100) DEFAULT NULL` |
| `direccion` | `varchar(100) DEFAULT NULL` |
| `ciudad` | `varchar(100) DEFAULT NULL` |
| `telefono` | `varchar(100) DEFAULT NULL` |
| `fecha_factura` | `date NULL DEFAULT NULL` |
| `fecha_vencimiento` | `date NULL DEFAULT NULL` |
| `forma_pago` | `varchar(100) DEFAULT NULL` |
| `concepto` | `varchar(200) DEFAULT NULL` |
| `valor_letra` | `varchar(200) DEFAULT NULL` |
| `subtotal` | `double NOT NULL DEFAULT '0'` |
| `iva` | `double NOT NULL DEFAULT '0'` |
| `descuento` | `double NOT NULL DEFAULT '0'` |
| `retefuente` | `double NOT NULL DEFAULT '0'` |
| `total` | `double NOT NULL DEFAULT '0'` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `direccion_empresa` | `varchar(100) DEFAULT NULL` |
| `ciudad_empresa` | `varchar(100) DEFAULT NULL` |
| `pbx_empresa` | `varchar(100) DEFAULT NULL` |
| `nit_empresa` | `varchar(100) DEFAULT NULL` |
| `regimen_empresa` | `varchar(100) DEFAULT NULL` |
| `resolucion_empresa` | `varchar(100) DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT NULL` |

## `tbl_facturas_detalle`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `factura` | `int(11) NOT NULL` |
| `descripcion` | `varchar(100) NOT NULL` |
| `cantidad` | `int(11) NOT NULL` |
| `valor` | `double NOT NULL` |
| `iva` | `double NOT NULL` |
| `total` | `double NOT NULL` |

## `tbl_motivos`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `estado` | `varchar(100) NOT NULL` |
| `motivo` | `varchar(100) NOT NULL` |

## `tbl_municipios`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `codigo_dane` | `varchar(10) NOT NULL DEFAULT '00000'` |
| `codigo_departamento` | `varchar(5) NOT NULL DEFAULT '00'` |
| `codigo_municipio` | `varchar(5) NOT NULL DEFAULT '000'` |
| `departamento` | `varchar(100) NOT NULL DEFAULT '0'` |
| `municipio` | `varchar(100) NOT NULL DEFAULT '0'` |
| `prioridad` | `varchar(20) CHARACTER SET utf8 NOT NULL DEFAULT 'URBANO'` |

## `tbl_municipios_homologacion`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `codigo_municipio` | `int(11) NOT NULL` |
| `escritura` | `varchar(100) NOT NULL` |

## `tbl_nomina`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(50) NOT NULL` |
| `fechaInicial` | `date NOT NULL` |
| `fechaFinal` | `date NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

## `tbl_numeros_guias`

| Atributo | Tipo legado |
|---|---|
| `guia` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `usuario` | `varchar(70) NOT NULL` |
| `cliente` | `varchar(70) NOT NULL` |

## `tbl_ordenes`

| Atributo | Tipo legado |
|---|---|
| `remision` | `int(11) NOT NULL AUTO_INCREMENT` |
| `ciudad` | `varchar(100) NOT NULL` |
| `fecha` | `date NOT NULL` |
| `pago` | `varchar(100) NOT NULL` |
| `remitente` | `varchar(100) NOT NULL` |
| `cliente` | `int(11) NOT NULL` |
| `nit` | `varchar(100) NOT NULL` |
| `direccion` | `varchar(100) NOT NULL` |
| `telefono` | `varchar(100) NOT NULL` |
| `usuario` | `varchar(100) NOT NULL` |
| `remision_cliente` | `varchar(100) NOT NULL` |
| `modificar` | `tinyint(1) NOT NULL DEFAULT '1'` |
| `tipo` | `tinyint(4) NOT NULL DEFAULT '0'` |
| `factura` | `int(11) NOT NULL DEFAULT '0'` |

## `tbl_ordenes_productos`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `remision` | `int(11) NOT NULL` |
| `producto` | `varchar(100) NOT NULL` |
| `tipo` | `varchar(100) NOT NULL` |
| `valor` | `int(11) NOT NULL` |
| `cantidad` | `int(11) NOT NULL` |

## `tbl_pistoleo_actualizaciones`

| Atributo | Tipo legado |
|---|---|
| `guia` | `bigint(20) NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `usuario` | `varchar(20) DEFAULT NULL` |

## `tbl_sincronizacion_cali`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `guia` | `bigint(20) NOT NULL` |
| `remision` | `int(11) NOT NULL DEFAULT '0'` |
| `gestion` | `varchar(100) NOT NULL DEFAULT 'cargue'` |
| `estado1` | `varchar(100) NOT NULL DEFAULT 'pendiente'` |
| `estado2` | `varchar(100) NOT NULL DEFAULT 'pendiente'` |
| `mensaje` | `varchar(500) DEFAULT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |

## `tbl_telemercadeo`

| Atributo | Tipo legado |
|---|---|
| `llamada` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `guia` | `bigint(20) NOT NULL` |
| `proveedor` | `varchar(70) NOT NULL` |
| `direccion` | `varchar(100) NOT NULL` |
| `Municipio` | `varchar(70) NOT NULL` |
| `datosAdicionales` | `varchar(500) NOT NULL` |
| `telefonos` | `varchar(200) NOT NULL DEFAULT ''` |
| `telemercadeo` | `tinyint(11) NOT NULL` |
| `atendio` | `varchar(200) NOT NULL DEFAULT ''` |
| `parentesco` | `varchar(50) NOT NULL` |
| `usuario` | `varchar(50) NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `llego` | `varchar(5) NOT NULL DEFAULT ''` |
| `atiempo` | `varchar(100) NOT NULL DEFAULT ''` |
| `obserbaciones` | `varchar(500) NOT NULL DEFAULT ''` |
| `email` | `varchar(100) NOT NULL DEFAULT ''` |
| `barrio` | `varchar(100) NOT NULL DEFAULT ''` |

## `tbl_telemercadeo_acciones`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `guia` | `bigint(20) NOT NULL` |
| `accion` | `varchar(500) NOT NULL` |
| `usuario` | `varchar(100) NOT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

## `tbl_usuarios`

| Atributo | Tipo legado |
|---|---|
| `codigo` | `int(11) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(20) NOT NULL` |
| `pass` | `varchar(20) NOT NULL` |
| `tipo` | `varchar(20) NOT NULL` |
| `estado` | `varchar(20) NOT NULL` |

## `tbl_usuarios_permisos`

| Atributo | Tipo legado |
|---|---|
| `usuario` | `int(11) NOT NULL` |
| `menu` | `tinyint(4) NOT NULL` |
| `tipo` | `varchar(1) NOT NULL` |

## `tbl_variables`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(70) NOT NULL` |
| `variable` | `varchar(100) NOT NULL` |
| `valor` | `varchar(100) NOT NULL` |

## `tbl_zonas`

| Atributo | Tipo legado |
|---|---|
| `id` | `int(11) NOT NULL AUTO_INCREMENT` |
| `zona` | `varchar(10) NOT NULL` |
| `nomzona` | `varchar(50) NOT NULL` |
| `municipio` | `varchar(255) NOT NULL` |
| `cruce1` | `varchar(10) NOT NULL` |
| `cruce2` | `varchar(10) NOT NULL` |
| `lim_sup` | `int(11) NOT NULL` |
| `lim_sup_letra` | `varchar(5) NOT NULL` |
| `lim_sup_cardinal` | `varchar(5) NOT NULL` |
| `lim_inf` | `int(11) NOT NULL` |
| `lim_inf_letra` | `varchar(5) NOT NULL` |
| `lim_inf_cardinal` | `varchar(5) NOT NULL` |
| `lim_izq` | `int(11) NOT NULL` |
| `lim_izq_letra` | `varchar(5) NOT NULL` |
| `lim_izq_cardinal` | `varchar(5) NOT NULL` |
| `lim_der` | `int(11) NOT NULL` |
| `lim_der_letra` | `varchar(5) NOT NULL` |
| `lim_der_cardinal` | `varchar(5) NOT NULL` |
| `valor` | `double NOT NULL` |
| `c1` | `tinyint(1) NOT NULL` |
| `c2` | `tinyint(1) NOT NULL` |
| `c3` | `tinyint(1) NOT NULL` |
| `c4` | `tinyint(1) NOT NULL` |

## `telecomcel`

| Atributo | Tipo legado |
|---|---|
| `provee` | `varchar(70) NOT NULL` |
| `newdirecci` | `varchar(70) DEFAULT NULL` |
| `descrip` | `varchar(70) DEFAULT NULL` |
| `telef1` | `varchar(70) DEFAULT NULL` |
| `telef2` | `varchar(70) DEFAULT NULL` |
| `varia2` | `varchar(70) DEFAULT NULL` |
| `mes` | `varchar(70) DEFAULT NULL` |
| `corte` | `varchar(70) DEFAULT NULL` |
| `atiende` | `varchar(70) DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `terreno` | `varchar(10) DEFAULT 'no'` |
| `f_actualizacion` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |
| `telemercad` | `varchar(70) DEFAULT NULL` |
| `guia` | `varchar(30) DEFAULT NULL` |

## `telecomcel2`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `provee` | `varchar(70) DEFAULT NULL` |
| `newdirecci` | `varchar(70) DEFAULT NULL` |
| `descrip` | `varchar(70) DEFAULT NULL` |
| `telef1` | `varchar(70) DEFAULT NULL` |
| `telef2` | `varchar(70) DEFAULT NULL` |
| `varia2` | `varchar(70) DEFAULT NULL` |
| `mes` | `varchar(70) DEFAULT NULL` |
| `corte` | `varchar(70) DEFAULT NULL` |
| `atiende` | `varchar(70) DEFAULT NULL` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `terreno` | `varchar(10) DEFAULT 'no'` |
| `f_actualizacion` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |

## `tmp_bd`

| Atributo | Tipo legado |
|---|---|
| `guia` | `bigint(20) NOT NULL` |
| `orden` | `varchar(70) NOT NULL` |
| `remision` | `int(11) NOT NULL` |
| `consecutivo` | `varchar(70) NOT NULL` |
| `cod_cliente` | `int(11) NOT NULL` |
| `remitente` | `varchar(100) NOT NULL` |
| `producto` | `varchar(70) NOT NULL` |
| `id_tipo` | `int(11) NOT NULL DEFAULT '0'` |
| `tipo` | `varchar(70) NOT NULL` |
| `id_destinatario` | `varchar(70) NOT NULL` |
| `destinatario` | `varchar(100) NOT NULL` |
| `direccion` | `varchar(100) NOT NULL` |
| `ciudad` | `varchar(70) NOT NULL` |
| `barrio` | `varchar(20) NOT NULL` |
| `newdirecci` | `varchar(100) NOT NULL` |
| `varia2` | `varchar(70) NOT NULL` |
| `descrip` | `varchar(70) NOT NULL` |
| `telefono` | `varchar(70) NOT NULL` |
| `prioridad` | `varchar(20) NOT NULL` |
| `zona` | `varchar(30) NOT NULL` |
| `fecham` | `date NOT NULL` |
| `comentario1` | `varchar(200) NOT NULL` |
| `comentario2` | `varchar(200) NOT NULL` |
| `comentario3` | `varchar(200) NOT NULL` |
| `comentario4` | `varchar(200) NOT NULL` |
| `comentario5` | `varchar(200) NOT NULL` |
| `comentario6` | `varchar(200) NOT NULL` |
| `peso` | `int(11) NOT NULL` |
| `x` | `int(11) NOT NULL` |
| `y` | `int(11) NOT NULL` |
| `z` | `int(11) NOT NULL` |
| `aux` | `varchar(70) NOT NULL` |
| `valor_cliente` | `int(11) NOT NULL` |
| `valor_mensa` | `int(11) NOT NULL` |
| `usuario` | `varchar(70) NOT NULL` |
| `municipio` | `varchar(70) NOT NULL` |
| `departamento` | `varchar(70) NOT NULL` |
| `codigo_dane` | `varchar(20) NOT NULL` |
| `estado` | `varchar(100) NOT NULL DEFAULT ''` |

## `tmp_incongruencias`

| Atributo | Tipo legado |
|---|---|
| `guia1` | `bigint(20) NOT NULL` |
| `estado1` | `varchar(100) NOT NULL` |
| `motivo1` | `varchar(100) NOT NULL` |
| `imagen1` | `varchar(200) NOT NULL` |
| `imagen2` | `varchar(200) NOT NULL` |
| `f_ingreso1` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |
| `f_verificacion1` | `timestamp NULL DEFAULT NULL` |
| `f_cargue1` | `timestamp NULL DEFAULT NULL` |
| `f_descargue1` | `timestamp NULL DEFAULT NULL` |
| `f_entrega1` | `timestamp NULL DEFAULT NULL` |
| `f_liberacion1` | `timestamp NULL DEFAULT NULL` |
| `f_maxima1` | `date NOT NULL` |
| `remision1` | `int(11) NOT NULL` |
| `orden1` | `varchar(100) NOT NULL` |
| `cod_mensa1` | `varchar(100) NOT NULL` |
| `mensajero1` | `varchar(100) NOT NULL` |
| `cod_cliente` | `int(11) NOT NULL` |
| `cliente` | `varchar(100) NOT NULL` |
| `remitente1` | `varchar(100) NOT NULL` |
| `producto1` | `varchar(100) NOT NULL` |
| `tipo1` | `varchar(100) NOT NULL` |
| `id_destinatario1` | `varchar(100) NOT NULL` |
| `destinatario1` | `varchar(100) NOT NULL` |
| `direccion` | `varchar(100) NOT NULL` |
| `ciudad` | `varchar(100) NOT NULL` |
| `barrio1` | `varchar(100) NOT NULL` |
| `descripcion1` | `varchar(100) NOT NULL` |
| `direccion_actualizada1` | `varchar(100) NOT NULL` |
| `ciudad_actualizada1` | `varchar(100) NOT NULL` |
| `guia2` | `bigint(20) NOT NULL` |
| `estado2` | `varchar(100) NOT NULL` |
| `motivo2` | `varchar(100) NOT NULL` |
| `imagen3` | `varchar(200) NOT NULL` |
| `imagen4` | `varchar(200) NOT NULL` |
| `f_ingreso2` | `timestamp NULL DEFAULT NULL` |
| `f_verificacion2` | `timestamp NULL DEFAULT NULL` |
| `f_cargue2` | `timestamp NULL DEFAULT NULL` |
| `f_descargue2` | `timestamp NULL DEFAULT NULL` |
| `f_entrega2` | `timestamp NULL DEFAULT NULL` |
| `f_liberacion2` | `timestamp NULL DEFAULT NULL` |
| `f_maxima2` | `date NOT NULL` |
| `remision2` | `int(11) NOT NULL` |
| `orden2` | `varchar(100) NOT NULL` |
| `cod_mensa2` | `varchar(100) NOT NULL` |
| `mensajero2` | `varchar(100) NOT NULL` |
| `remitente2` | `varchar(100) NOT NULL` |
| `producto2` | `varchar(100) NOT NULL` |
| `tipo2` | `varchar(100) NOT NULL` |
| `id_destinatario2` | `varchar(100) NOT NULL` |
| `destinatario2` | `varchar(100) NOT NULL` |
| `barrio2` | `varchar(100) NOT NULL` |
| `descripcion2` | `varchar(100) NOT NULL` |
| `direccion_actualizada2` | `varchar(100) NOT NULL` |
| `ciudad_actualizada2` | `varchar(100) NOT NULL` |
| `usuario` | `varchar(100) NOT NULL` |
| `incongruencia` | `varchar(100) NOT NULL` |

## `tmp_munizon`

| Atributo | Tipo legado |
|---|---|
| `guia` | `bigint(20) DEFAULT NULL` |
| `municipio` | `varchar(100) DEFAULT NULL` |
| `codigo_usuario` | `int(11) DEFAULT NULL` |
| `codigo_municipio` | `varchar(5) DEFAULT NULL` |

## `tmp_nomina`

| Atributo | Tipo legado |
|---|---|
| `usuario` | `varchar(50) NOT NULL` |
| `guia` | `bigint(20) NOT NULL` |
| `cod_mensa` | `int(11) NOT NULL DEFAULT '0'` |
| `valor_mensa` | `int(11) NOT NULL DEFAULT '0'` |

## `usuarios`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `pass` | `varchar(70) NOT NULL` |
| `tipo` | `varchar(70) DEFAULT 'mensajero'` |
| `nombre_completo` | `varchar(100) NOT NULL` |
| `mac` | `varchar(500) DEFAULT NULL` |
| `codigo_agencia` | `int(11) NOT NULL` |

## `zonificacion`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `direccion` | `varchar(255) NOT NULL` |
| `guia` | `VARCHAR(20) NOT NULL` |
| `municipio` | `varchar(255) NOT NULL` |
| `nom` | `varchar(30) DEFAULT NULL` |
| `num1` | `varchar(5) DEFAULT NULL` |
| `letra` | `varchar(5) DEFAULT NULL` |
| `sur` | `varchar(5) DEFAULT NULL` |
| `nom2` | `varchar(30) NOT NULL` |
| `num2` | `varchar(5) DEFAULT NULL` |
| `sur2` | `varchar(5) DEFAULT NULL` |
| `letra2` | `varchar(5) DEFAULT NULL` |
| `num3` | `varchar(5) DEFAULT NULL` |
| `resto` | `varchar(255) DEFAULT NULL` |
| `zona` | `varchar(10) DEFAULT NULL` |
| `usuario` | `varchar(70) NOT NULL` |

## `tbl_despacho_destinatarios`

| Atributo | Tipo legado |
|---|---|
| `id` | `INT NOT NULL AUTO_INCREMENT` |
| `cliente` | `varchar(100) DEFAULT NULL` |
| `destinatario` | `varchar(100) DEFAULT NULL` |
| `telefono` | `varchar(100) DEFAULT NULL` |
| `direccion` | `varchar(100) DEFAULT NULL` |
| `ciudad` | `varchar(100) DEFAULT NULL` |

## `tbl_despacho_pistoleo`

| Atributo | Tipo legado |
|---|---|
| `id` | `BIGINT(20) NOT NULL AUTO_INCREMENT` |
| `guia` | `VARCHAR(20) DEFAULT NULL` |
| `despacho` | `INT(11) DEFAULT NULL` |
| `caja` | `INT(11) DEFAULT NULL` |

## `tbl_despacho`

| Atributo | Tipo legado |
|---|---|
| `id` | `INT(11) NOT NULL AUTO_INCREMENT` |
| `destinatario` | `INT(11) DEFAULT NULL` |
| `caja` | `INT(11) DEFAULT NULL` |
| `fechaCreacion` | `timestamp NULL DEFAULT NULL` |
| `fechaDespacho` | `timestamp NULL DEFAULT NULL` |
| `estado` | `VARCHAR(20) NULL DEFAULT NULL` |

## `tbl_cargue_planillado`

| Atributo | Tipo legado |
|---|---|
| `id` | `INT(11) NOT NULL AUTO_INCREMENT` |
| `guia` | `VARCHAR(20) DEFAULT NULL` |
| `doc_cargue` | `int(11) DEFAULT '0'` |

## Tablas auxiliares referidas por procedimientos

Estas cinco tablas no están en `sqlTablas.sql`; sus definiciones se tomaron de `viejos/tablas.sql` porque los procedimientos de `sqlMercurio.sql` aún las consultan o modifican. Se añadieron al esquema de compatibilidad sin datos. Falta cotejar los tipos con una base operativa.

### `descargue`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(70) DEFAULT NULL` |
| `fecha` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP` |

### `destinatario_retorno`

| Atributo | Tipo legado |
|---|---|
| `nombre` | `varchar(100) NOT NULL` |
| `ciudad` | `varchar(100) NOT NULL` |
| `direccion` | `varchar(200) NOT NULL` |
| `cargo` | `varchar(100) NOT NULL` |
| `empresa` | `varchar(100) NOT NULL` |
| `telefono` | `varchar(100) NOT NULL DEFAULT '0'` |
| `datos_adicionales` | `varchar(100) NOT NULL` |

### `documento_devolucion`

| Atributo | Tipo legado |
|---|---|
| `documento` | `int(11) NOT NULL AUTO_INCREMENT` |
| `usuario` | `varchar(100) NOT NULL` |
| `destinatario` | `varchar(100) NOT NULL` |
| `estado` | `varchar(20) NOT NULL` |
| `fecha` | `date NOT NULL` |
| `comentario` | `varchar(300) NOT NULL` |

### `productos`

| Atributo | Tipo legado |
|---|---|
| `codigo` | `varchar(20) NOT NULL` |
| `nombre` | `varchar(100) NOT NULL` |
| `cliente` | `varchar(100) NOT NULL` |

### `retorno_fisicos`

| Atributo | Tipo legado |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT` |
| `documento` | `int(11) NOT NULL` |
| `guia` | `bigint(20) NOT NULL` |
| `producto` | `varchar(20) NOT NULL` |
| `caja` | `tinyint(4) NOT NULL` |
| `dato_adicional` | `varchar(200) NOT NULL` |

## Procedimientos almacenados

Procedimientos detectados: **288**. La lógica debe migrarse como reglas/servicios PostgreSQL y no exponerse como SQL MySQL al navegador.

- `jConsultarIngresoUsuario`
- `jGuardarAgencia`
- `jAgregarAgenciaUsuario`
- `jQuitarAgenciaUsuario`
- `jQuitarTodasLasAgenciasUsuario`
- `jListarAgencias`
- `jActualizarPassword`
- `jListarAgenciasUsuario`
- `jListarMunicipios`
- `jListarMunicipiosPPM`
- `jActualizarAgencia`
- `jGuardarUsuario`
- `jListarUsuarios`
- `jListarUsuarios_2`
- `jCrearDocumentoDescargue`
- `jUltimoDocumentoDescargue`
- `jDescargarGuia`
- `jConsultarPlanillaCargue`
- `jConsultarPlanillasCargues`
- `jCargarDescargarGuia`
- `jDescargarDevolucion`
- `jCrearDocumentoCargue`
- `jUltimoDocumentoCargue`
- `jConsultarEstadoGuia`
- `jConsultarEstadoGuia_2`
- `jInsertarGestion`
- `jInsertarSincronizacion`
- `jInsertarGestionBD`
- `jInsertarGestionBD2`
- `jInsertarAccion`
- `jRetenerGuia`
- `jLiberarGuia`
- `jLiberarEnBloque`
- `jCambioEstadoBloqueDevolucion`
- `jCambioEstadoBloqueEntrega`
- `jDescargarFaltanteGuia`
- `jCambioDeEstadoDevolucion`
- `jCambioDeEstadoEntrega`
- `jVerificarGuia`
- `jVerificarGuiaSinBD`
- `jCruzarVerificacionSinBD`
- `jUltimoDocumentoPsitoleo`
- `jPendientesMensajero`
- `jPendientesMensajero2`
- `jListarMensajeros`
- `jListarMensajeros_2`
- `jListarZonas`
- `jListarZonasALL`
- `jGuardarZona`
- `jActualizarZona`
- `jLimiteCompartido`
- `jCargarGuia`
- `jCargarGuia2_0`
- `jLiberarCargarGuia`
- `jCantidadCargada`
- `jCantidadDescargada`
- `jListarClientes`
- `jListarClientesTarifas`
- `jListarClientes_2`
- `jConsultarGestion`
- `jConsultarAcciones`
- `jConsultarPendientesTodosMensajeros`
- `jInformePendientesMensajeros`
- `jInformePendientesMensajerosU`
- `jInformePendientesMensajerosP`
- `jInformePendientesMensajerosDetalle`
- `jPendientesCasillerosZona`
- `jPendientesCasillerosZona_2`
- `jPendientesCasillerosMunicipio`
- `jPendientesCasillerosMunicipio_2`
- `jPendientesCasillerosTodos`
- `jPendientesCasilleros1`
- `jPendientesCasilleros2`
- `JPendientesGestion`
- `jPendientesVencidos`
- `jPendientesVenceHoy`
- `jPendientesVenceManana`
- `jPendientesProximos`
- `jPendientesTodos`
- `jPendientesProximosTodos`
- `jPendientesVenceMananaTodos`
- `jPendientesVenceHoyTodos`
- `jPendientesVencidoTodos`
- `jPendientesTotal`
- `jImagenesPendientesFechas`
- `jImagenesPendientesFechas2`
- `jEstadosClientes`
- `jEstadosClientes_1`
- `jEstadosClientes_2`
- `jEstadosClientes_3`
- `jEstadosClientesTodos`
- `jEstadosTodos_1`
- `jEstadosTodos_2`
- `jEstadosTodos_3`
- `jDistribucionDiasMensajeros`
- `jDistribucionDiasMensajeros_2`
- `jDistribucionDiasMensajeros_3`
- `jDistribucionDiasMensajeros_4`
- `jConsultarGuiaDigitalizacion`
- `jActualizarImagen_1`
- `jActualizarImagen_2`
- `jActualizarImagen_3`
- `jConsultarGuia`
- `jConsultarGuia2`
- `jConsultarID`
- `jConsultarIDGuia`
- `jConsultarGuiaIDGuia_2`
- `jConsultarDireccionGuia`
- `jConsultarDireccionGuia_2`
- `jConsultarDocumentosDespachos`
- `jConsultarCajasDocumento`
- `jEmpacarGuia`
- `jConsultarSiGuiaEmpacada`
- `jConsultarProductoDespacho`
- `jListarDestinatariosDespachos`
- `jCrearDestinatarioDespacho`
- `jCrearDocumentos`
- `jGuardarTarifaCliente`
- `jModificarTarifaCliente`
- `jEliminarTarifa`
- `jConsultarTarifasCliente`
- `jActualizarTarifaCliente`
- `jGuardarGestionAutomatica`
- `jListarGestionAutomatica`
- `jEliminarGestionAutomatica`
- `jDiasCargueMensajerosUrbano`
- `jDiasCargueMensajerosUrbanoDetalle`
- `jDiasCargueMensajerosPoblaciones`
- `jDiasDescargueMensajerosUrbano`
- `jDiasDescargueMensajerosUrbanoDetalle`
- `jDiasDescargueMensajerosPoblaciones`
- `jDiasCargueZonas`
- `jDiasCargueZonasDetalle`
- `jConsultarIncongruenciasDev_1`
- `jConsultarIncongruenciasDev_2`
- `jInsertarIncongruencia`
- `jEliminarIncongruencias`
- `jConsultarIncongruencias`
- `jConsultarIncongruenciaDetalle`
- `jConsultarIncongruenciasEnt_1`
- `jConsultarIncongruenciasEnt_2`
- `jConsultaPorClientes`
- `jConsultaPorClientes2`
- `jConsultaPorClientes3`
- `jConsultarOrdenesCliente`
- `jGuardarFactura`
- `jConsularDatosOrden`
- `jGuardarOrden`
- `jConsultarUltimaOrden`
- `jConsultarVariables`
- `jGuardarVariable`
- `jImportarBD`
- `jVaciarTablaBD`
- `jVaciarTablaBDTodo`
- `jGuardarTipoMarcacionOrden`
- `jConsultarOrdenMarcacionTMP0`
- `jConsultarOrdenMarcacionTMP1`
- `jConsultarOrdenMarcacionTMP2`
- `jConsultarOrdenMarcacionTMP3`
- `jConsultarOrdenMarcacionTMP4`
- `jConsultarOrdenMarcacionTMP5`
- `jCalcularPesosVolumetricos`
- `jMarcarTarifaEnGuias0`
- `jMarcarTarifaEnGuias1`
- `jMarcarTarifaEnGuias2`
- `jMarcarTarifaEnGuias3`
- `jMarcarTarifaEnGuias4`
- `jMarcarTarifaEnGuias5`
- `jMarcarTarifaEnGuias6`
- `jMarcarTarifaEnGuias7`
- `jInsertarBDSistema`
- `jVerDuplicadosBD`
- `jVerIngresadosBD`
- `jVerNoIngresadosBD`
- `jVerNoActualizadosBD`
- `jConsultarOrdenMarcacion0`
- `jConsultarOrdenMarcacion1`
- `jConsultarOrdenMarcacion2`
- `jConsultarOrdenMarcacion3`
- `jConsultarOrdenMarcacion4`
- `jConsultarOrdenMarcacion5`
- `jActualizarBDSistema`
- `jCrearFactura`
- `jUltimaFactura`
- `jConsultarOrdenesFactura`
- `jConsultarOrdenFactura`
- `jMarcarOrdenFactura`
- `jConsultarDatosFacturaAnterior`
- `jGuardarDatosClientes`
- `jConsultarDatosClientes`
- `jactualizarDatosClientes`
- `jGuardarMensajero`
- `jActualizarMensajero`
- `jConsultarDatosMensajero`
- `jConsultarGestionUsuarios`
- `jConsultarAccionesUsuarios`
- `jIngresarGuiaColaImpresion`
- `jConsultarGuiasRemision`
- `jConsultarGuiaImpresion0`
- `jConsultarGuiaImpresion1`
- `jConsultarGuiasImprimirOrden0`
- `jConsultarGuiasImprimirOrden1`
- `jAsignarOrdenGuiaImpresion`
- `jLimpiarColaImpresion`
- `jinsertarPistoleoBD`
- `jSincronizarCargue`
- `jSincronizarBD`
- `jSincronizarAccion`
- `jSincronizarGestion`
- `jSincronizarTelemercadeo`
- `jSincronizarCE`
- `jInsertarTMK`
- `jConsultarGuiaTMK`
- `jConsultarHistorialTMK1`
- `jConsultarHistorialTMK2`
- `jConstltarTMKFechas`
- `jConstltarTMKRemision`
- `jConstltarTMKOrden`
- `jInicioDescargo`
- `jInicioPendientesMensajeros`
- `jInicioCierreGestion`
- `jConsultarTelemercadeoResumido`
- `jConsultarTelemercadeoResumido2`
- `jConsultarTelemercadeoUsuario`
- `jConsultarTelemercadeoUsuario2`
- `jConsultarRemisionResumido`
- `jConsultarRemisionResumido2`
- `jConsultarRemisionResumido3`
- `jConsultarOrdenResumido`
- `jConsultarOrdenResumido2`
- `jVerificarEnBloque`
- `jRetenerEnBloque`
- `jConsultarCarguesVSDescargues`
- `jConsultarCarguesVSDescargues2`
- `jConsultarConsecutivoResumido`
- `jConsultarConsecutivoResumido2`
- `jConsultarVentasDiarias`
- `jConsultarOrdenFechaCliente`
- `jConsultarOrdenFechaCliente2`
- `jConsultarOrdenFechaCliente3`
- `jConsultarConsecutivoFechaCliente`
- `jConsultarConsecutivoFechaCliente2`
- `jConsultarConsecutivoFechaCliente3`
- `jConsultarRemisionFechaCliente`
- `jConsultarRemisionFechaCliente2`
- `jConsultarRemisionFechaCliente3`
- `jInsertarActualizacionEnTerreno`
- `jGuardarCostoFijo`
- `jConsultarEntregasSinImagen`
- `jConsultarEntregasSinImagen2`
- `jConsultarEntregasSinImagen3`
- `jConsultarEntregasSinImagen4`
- `jConsultarRegistrosSinVerificar`
- `jConsultarRegistrosSinCruzar`
- `jExportarPistoelo`
- `jConsultarDevolucionesSinMotivo`
- `jConsultarHistorialID`
- `jConsultarHistorialDireccion`
- `jAsignarOrigen`
- `jHomologarTodosMunicipios`
- `jHomologarMunicipio2`
- `jConsultarNoHomologados`
- `jHomologarMunicipio`
- `jGuardarHomologarMunicipio`
- `jBDZonificar`
- `jListarZonasZ`
- `JDevolucionesIniciales_1`
- `JDevolucionesIniciales_2`
- `JDevolucionesIniciales_3`
- `jCrearMunicipio`
- `jCoonsultarMunicipioID`
- `jActualizarMunicipio`
- `jconsultarOSZonificar`
- `jMarcarNominaMensajerosTodos`
- `jMarcarNominaMensajero`
- `jCrearNominaMensajeros`
- `jConsultarUltimaNominaMensajero`
- `jBuscarMensajeroLista`
- `jBuscarMensajeroListaCodigo`
- `jListarMotivos`
- `jBorrarMotivos`
- `jGuardarMotivo`
- `jCargarGuiaPlanilla`
- `jConsultarCarguePlanillado`
- `jGuardarDestinatarioDespacho`
- `jDespacharGuia1`
- `jDespacharGuia2`
- `jConsultarGuiasDespacho`
