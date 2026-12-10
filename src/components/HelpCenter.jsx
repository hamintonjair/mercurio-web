import { useMemo, useState } from 'react'
import {
  Activity, Archive, ArrowRight, BookOpen, Boxes, BriefcaseBusiness, Building2,
  Check, CheckCircle2, ClipboardCheck, ContactRound, Database, FileBarChart,
  FileClock, FileText, Gauge, HelpCircle, Layers, MapPinned, PackageCheck,
  PackageSearch, PhoneCall, Printer, ReceiptText, Route, Search, Settings2,
  ShieldCheck, Sparkles, Truck, X, ZoomIn,
} from 'lucide-react'
import './operations.css'
import './distribution.css'

const MODULES_GUIDE = [
  {
    id: 'inicio',
    moduleId: 'inicio',
    group: 'General',
    icon: Gauge,
    title: 'Resumen (Tablero principal)',
    roles: ['Admin', 'Operador', 'Facturación', 'Contabilidad', 'Consulta'],
    summary: 'Vista panorámica en tiempo real de toda la operación logística del día y de los últimos 7 días.',
    steps: [
      'Consulta los 4 indicadores principales: Envíos del día, Entregas completadas, Pendientes por entregar y Novedades reportadas.',
      'Revisa la gráfica de ingresos vs. entregas de los últimos 7 días y el anillo de distribución por estado.',
      'En "Últimos envíos" ves las guías más recientes con el mensajero asignado y zona; haz clic en cualquier fila para abrir su ficha detallada.',
      'Se actualiza automáticamente en tiempo real cuando un mensajero reporta una entrega o devolución.',
    ],
    notes: [
      ['Tiempo real', 'Conectado a Supabase Realtime: los contadores cambian solos sin recargar la página.'],
      ['Campana de alertas', 'El ícono de campana arriba a la derecha te lleva directo a novedades abiertas o guías pendientes.'],
      ['Buscador global', 'Presiona Ctrl+K en cualquier momento para saltar a cualquier módulo o buscar una guía.'],
    ],
    faq: [
      ['¿Por qué un mensajero no ve el Resumen?', 'El rol Mensajero entra directo a su portal enfocado "Mis entregas" para proteger la privacidad de otros clientes y mensajeros.'],
    ],
    tip: 'Haz clic en "+ Crear envío" arriba a la derecha para saltar directo a Ingreso de envíos.',
  },
  {
    id: 'ingreso',
    moduleId: 'ingreso',
    group: 'Operación',
    icon: PackageSearch,
    image: '/manual/bases.png',
    caption: 'Ingreso rápido de guías con consecutivo automático, cliente y municipio DANE.',
    title: 'Ingreso de envíos',
    roles: ['Admin', 'Operador'],
    summary: 'Puerta de entrada de todos los envíos (locales urbanos y regionales a otras ciudades). Aquí nace cada guía en estado BASE DE DATOS.',
    steps: [
      'Haz clic en "+ Crear guía" y escanea el código de barras o pulsa "Generar #" para crear un número automático (ej. MG12091234).',
      'Si es una empresa a la que le vas a facturar, elígela en "Cliente" (rellena solo el Remitente); si es particular de mostrador, déjalo en "Cliente ocasional".',
      'Selecciona los chips de Producto y Prioridad, llena Destinatario, Dirección, Municipio destino (catálogo oficial de 1.122 municipios DANE) y Valor cliente ($).',
      'Si necesitas Remisión, Orden (con botón Generar #), ID/Cédula del destinatario, Tipo de servicio (Urbano/Regional/Nacional) o Peso, abre "+ Mostrar remisión, orden, peso, zona y observaciones".',
      'Marca "Crear otra al guardar" si vas a digitar varias guías seguidas sin cerrar el formulario.',
    ],
    notes: [
      ['Valor cliente ($)', 'Es el flete que le cobras al cliente por ese envío; suma en Informes → Ventas diarias y en Facturación automática.'],
      ['Valor mensajero ($)', 'Opcional (dejar en 0): si está en 0, la Nómina usa automáticamente el Precio base configurado en el perfil del mensajero.'],
      ['Imprimir rótulos', 'Usa el ícono de impresora en cada fila o "Imprimir lote" arriba para sacar rótulos con código de barras Code-39.'],
    ],
    faq: [
      ['¿Es obligatorio elegir un Cliente?', 'No para operar el envío, pero SÍ es necesario si luego quieres facturarlo automáticamente a esa empresa o aplicarle tarifas pactadas.'],
      ['¿Aquí se ingresan tanto envíos locales como a otras ciudades?', 'Sí. Todos nacen aquí; luego los locales salen por Distribución y los de otra ciudad por Despachos.'],
    ],
    tip: 'En la tabla ya puedes ver el Mensajero asignado y buscar directamente por guía, destinatario, mensajero o municipio.',
  },
  {
    id: 'bases',
    moduleId: 'bases',
    group: 'Operación',
    icon: Database,
    image: '/manual/bases.png',
    caption: 'Importación masiva de guías desde CSV o pegado directo desde Excel.',
    title: 'Carga de bases (CSV / Excel)',
    roles: ['Admin', 'Operador'],
    summary: 'Importa cientos de guías a la vez desde Excel o CSV sin digitarlas una por una, o actualiza direcciones y valores de guías existentes.',
    steps: [
      'Descarga la plantilla CSV oficial o copia las filas con encabezados directamente desde Excel y pégalas en el cuadro.',
      'Elige el modo: "Ingresar base nueva" (crea guías en BASE DE DATOS) o "Actualizar base existente" (corrige teléfonos, direcciones, zonas o valores).',
      'Haz clic en "Cargar lote": el sistema procesa en bloques de 500 filas, valida duplicados y te muestra exactamente cuántas entraron y cuántas fueron rechazadas.',
      'Si alguna fila fue rechazada, descárgala con "Exportar rechazadas CSV" para corregirla sin repetir todo el archivo.',
    ],
    notes: [
      ['Duplicados seguros', 'Si una guía ya existe, se marca como rechazada por fila sin detener ni dañar el resto del lote.'],
      ['Remisión masiva', 'Incluye la columna "remision" en tu Excel para poder facturar todo ese lote junto después.'],
    ],
    faq: [
      ['¿Qué formato de fechas acepta?', 'Formato estándar YYYY-MM-DD (ej. 2026-12-09).'],
    ],
    tip: 'Después de cargar una base nueva, ve a Zonificación y pulsa "Zonificar guías" para clasificar todas sus direcciones en segundos.',
  },
  {
    id: 'guias',
    moduleId: 'guias',
    group: 'Operación',
    icon: FileText,
    title: 'Guías y manifiestos',
    roles: ['Admin', 'Operador', 'Facturación', 'Contabilidad', 'Consulta'],
    summary: 'Consulta general de todas las guías registradas con su estado actual, mensajero asignado, cliente e impresión individual o por lotes.',
    steps: [
      'Usa el buscador superior para filtrar por número de guía, destinatario, remitente, mensajero, municipio o estado.',
      'Haz clic en el ícono de impresora en cualquier fila para generar el rótulo individual con código de barras.',
      'Usa "Imprimir lote" para imprimir hasta 100 rótulos en una sola ventana lista para PDF o impresora térmica/láser.',
    ],
    notes: [
      ['Actualización en vivo', 'Refleja automáticamente los cambios que hagan despacho o los mensajeros desde su portal.'],
    ],
    faq: [
      ['¿Por qué una guía devuelta sigue apareciendo aquí?', 'Las guías nunca se borran por auditoría; conservan su estado final (ENTREGA EFECTIVA, RETORNO FISICO, etc.).'],
    ],
    tip: 'Ideal para recepción o consulta rápida cuando un cliente llama preguntando en qué estado va su envío.',
  },
  {
    id: 'ordenes',
    moduleId: 'ordenes',
    group: 'Operación',
    icon: Archive,
    title: 'Órdenes y remisiones',
    roles: ['Admin', 'Operador', 'Facturación'],
    summary: 'Registra lotes o recogidas de clientes empresariales con el detalle de servicios y cantidades, y genera su factura oficial en 1 clic.',
    steps: [
      'Pulsa "+ Nueva orden / remisión", elige el Cliente registrado (auto-rellena NIT, dirección, teléfono, ciudad y forma de pago) y guarda.',
      'En el panel de productos de la remisión, elige Servicio/Producto y Modalidad/Tipo en los selectores, ingresa valor unitario y cantidad, y agrega cada línea.',
      'Revisa el total calculado automáticamente y, cuando esté listo, haz clic en el ícono verde de factura (o "Generar factura") para crear la factura en Facturación.',
    ],
    notes: [
      ['Remisión del cliente', 'Campo opcional para anotar el número de orden de compra o papel que entrega el cliente (ej. OC-450).'],
      ['Bloqueo tras facturar', 'Al facturar la remisión, cambia de "Pendiente" a "Factura #N" en verde y se bloquea para evitar doble cobro.'],
    ],
    faq: [
      ['¿Qué productos se registran aquí?', 'Servicios logísticos contratados en la recogida (DOCUMENTOS, SOBRES, PAQUETERIA, ENCOMIENDA, etc.) con su valor unitario y cantidad.'],
    ],
    tip: 'Si te equivocas antes de facturar, puedes editar la orden, quitar líneas o eliminar la remisión con confirmación Mercurio.',
  },
  {
    id: 'distribucion',
    moduleId: 'distribucion',
    group: 'Operación',
    icon: Route,
    image: '/manual/distribucion.png',
    caption: 'Distribución en bloque con selector múltiple de zonas por ciudad y planillas automáticas.',
    title: 'Distribución',
    roles: ['Admin', 'Operador'],
    summary: 'Corazón operativo del reparto: controla cada cambio de estado (individual o hasta 500 guías en bloque) y asigna rutas a mensajeros.',
    steps: [
      'Cola individual: busca la guía, selecciona el próximo estado permitido, completa los datos y pulsa el ícono de guardar.',
      'Operación en bloque: elige la acción (Verificar, Cargar a mensajero, Descargar entregas, Entrega efectiva, Devolución, Liberar, Retener o Faltante).',
      'Al elegir "Cargar a mensajero en bloque" y seleccionar un mensajero, se auto-rellena su zona principal y puedes marcar VARIAS zonas de esa ciudad a la vez.',
      'Usa "Cargar elegibles de la cola" para traer automáticamente las guías que cumplen la transición y pulsa Ejecutar.',
    ],
    notes: [
      ['Documento automático', 'Si dejas vacío el Documento de cargue o descargue en bloque, el sistema crea el consecutivo oficial automáticamente.'],
      ['DEVOLUCION vs. LIBERADO', 'DEVOLUCION = intento fallido en calle con motivo. LIBERADO = oficina recibe el paquete de vuelta en bodega para reasignarlo a otro mensajero.'],
      ['Bloqueo de Retorno físico', 'Una guía cerrada en RETORNO FISICO queda bloqueada aquí para que nadie la vuelva a cargar por error.'],
    ],
    faq: [
      ['¿Se guarda en la base de datos todo lo hecho en bloque?', 'Sí: actualiza legacy.principal, crea planilla en legacy.cargue/descargue y deja trazabilidad en legacy.gestion y legacy.acciones.'],
    ],
    tip: 'Deja abierta esta pantalla mientras los mensajeros reportan entregas: se actualiza sola en tiempo real.',
  },
  {
    id: 'despachos',
    moduleId: 'despachos',
    group: 'Operación',
    icon: Boxes,
    title: 'Despachos (a otras ciudades / sedes)',
    roles: ['Admin', 'Operador'],
    summary: 'Consolida guías en cajas físicas y despáchalas hacia otras ciudades, agencias o aliados regionales.',
    steps: [
      'Si es la primera vez que envías a esa ciudad o aliado, créalo en "+ Nuevo destinatario / sede".',
      'En "Despachos y pistoleo", selecciona la sede destino, indica el número de caja inicial y pulsa "Crear despacho".',
      'Escanea o escribe cada guía que metes en la caja (el ID del despacho se asocia automáticamente).',
      'Al cerrar y enviar la caja, haz clic en el ícono verde de Despachar: el despacho pasa a DESPACHADO y todas sus guías se actualizan a estado DESPACHADO en toda la plataforma.',
    ],
    notes: [
      ['Diferencia con Distribución', 'Distribución es para reparto local con mensajero; Despachos es para consolidar cajas hacia otra ciudad o sede aliada.'],
      ['Correcciones antes de enviar', 'Mientras el despacho esté ABIERTO puedes quitar guías o eliminar el despacho completo.'],
    ],
    faq: [
      ['¿Qué pasa en Distribución con una guía DESPACHADA?', 'Aparece con estado DESPACHADO y cuando llegue a la sede destino puede pasar a VERIFICADO, EN ZONA o LIBERADO.'],
    ],
    tip: 'Usa la pestaña "Destinatarios / Sedes" para mantener al día las direcciones y teléfonos de tus agencias aliadas.',
  },
  {
    id: 'devoluciones',
    moduleId: 'devoluciones',
    group: 'Operación',
    icon: PackageCheck,
    title: 'Devolución física',
    roles: ['Admin', 'Operador'],
    summary: 'Empaca por cajas las guías devueltas que se retornan físicamente al cliente o remitente y cierra su ciclo operativo.',
    steps: [
      'Selecciona el Destinatario de retorno o un Cliente registrado en el desplegable superior y pulsa "Crear documento abierto".',
      'Haz clic en el ícono de caja sobre el documento abierto para abrir el panel de empaque.',
      'Escanea cada guía (admite alfanuméricas como MG12081196), elige el Producto de retorno y el número de Caja, y pulsa "Empacar guía".',
      'Cuando termines de empacar todas las guías de ese destino, pulsa "Cerrar y enviar retorno": el documento se cierra y las guías pasan a RETORNO FISICO.',
    ],
    notes: [
      ['Catálogos integrados', 'Abajo tienes "Administrar destinatarios de retorno" y "Administrar productos de retorno" (con botón Generar # para el código, edición y eliminación).'],
      ['Persistencia segura', 'Si sales de la pantalla y vuelves después, tu documento abierto y todas las guías ya empacadas siguen guardadas en Supabase.'],
    ],
    faq: [
      ['¿Para qué sirven los Productos de retorno?', 'Clasifican qué tipo de artículo físico devuelves al cliente (Sobres, Tarjetas, Contratos, Paquetes, etc.) dentro de cada caja.'],
    ],
    tip: 'Mientras el documento esté abierto puedes seguir agregando guías, quitar una guía equivocada o eliminar el documento.',
  },
  {
    id: 'planillado',
    moduleId: 'planillado',
    group: 'Operación',
    icon: FileClock,
    title: 'Planillado de cargue',
    roles: ['Admin', 'Operador'],
    summary: 'Control físico con pistoleo de las guías cargadas a un mensajero e impresión del manifiesto firmable de salida.',
    steps: [
      'Elige en el desplegable la planilla reciente creada en Distribución (muestra número, mensajero, cantidad de guías activas y fecha).',
      'Escanea cada guía con lector de código de barras en "Escanea o escribe la guía" o pulsa "Verificar todas" para confirmar el lote completo.',
      'Haz clic en "Imprimir planilla" para generar el manifiesto listo para firma del mensajero.',
    ],
    notes: [
      ['Planillas activas', 'El desplegable oculta planillas antiguas que quedaron sin guías activas (si necesitas una histórica, digita su número en "O buscar por # de documento").'],
    ],
    faq: [
      ['¿De dónde sale el Documento de cargue?', 'Se genera automáticamente en Distribución cuando cargas guías en bloque a un mensajero (EN ZONA).'],
    ],
    tip: 'Úsalo antes de que el mensajero salga a ruta para asegurar que lleva físicamente el 100% de las guías de su planilla.',
  },
  {
    id: 'seguimiento',
    moduleId: 'seguimiento',
    group: 'Operación',
    icon: Activity,
    image: '/manual/seguimiento.png',
    caption: 'Trazabilidad individual con mensajero asignado y consulta por lotes exportable a CSV.',
    title: 'Seguimiento',
    roles: ['Admin', 'Operador', 'Facturación', 'Contabilidad', 'Consulta'],
    summary: 'Rastrea el recorrido completo de una guía individual o consulta hasta 500 guías o cédulas de destinatario en una sola búsqueda.',
    steps: [
      'Consulta individual: escribe el número de guía y pulsa Consultar para ver destinatario, mensajero asignado, zona y toda la línea de tiempo con usuario y hora.',
      'Consulta por lotes: elige buscar por "Número de guía" o por "ID / Cédula del destinatario", pega hasta 500 valores y pulsa Consultar lote.',
      'Descarga la tabla resultante directo a Excel con "Exportar CSV".',
    ],
    notes: [
      ['ID Dest.', 'Corresponde al documento de identidad (cédula/NIT) de quien recibe el envío; si no se digitó al ingresar la guía muestra SIN ID.'],
    ],
    faq: [
      ['¿Se puede editar el historial de seguimiento?', 'No: legacy.gestion es inmutable desde el navegador para garantizar auditoría real.'],
    ],
    tip: 'La búsqueda por cédula en Consulta por lotes es ideal cuando un destinatario llama sin recordar su número de guía.',
  },
  {
    id: 'entregas',
    moduleId: 'entregas',
    group: 'Operación',
    icon: PackageCheck,
    image: '/manual/entregas.png',
    caption: 'Carga de soportes fotográficos o PDF en almacenamiento privado Supabase Storage.',
    title: 'Prueba de entrega',
    roles: ['Admin', 'Operador'],
    summary: 'Adjunta y consulta fotos o PDFs firmados como evidencia oficial de entrega efectiva.',
    steps: [
      'Busca la guía en la tabla y haz clic en el ícono de subir soporte (flecha arriba).',
      'Elige Entrega efectiva o Entrega bajo puerta, confirma la fecha y sube la foto o PDF (máx. 5 MB).',
      'Al guardar, el archivo queda protegido en Supabase Storage (bucket privado mercurio-pod) y se consulta con el ícono del ojo.',
    ],
    notes: [
      ['Desde el celular del mensajero', 'Las fotos que sube un mensajero desde "Mis entregas" también quedan guardadas aquí automáticamente.'],
    ],
    faq: [
      ['¿Qué formatos admite?', 'JPG, PNG, WebP y PDF hasta 5 MB por archivo.'],
    ],
    tip: 'Revisa Informes → Entregas sin imagen para detectar qué entregas aún no tienen soporte cargado.',
  },
  {
    id: 'mis_entregas',
    moduleId: 'mis_entregas',
    group: 'Mensajero',
    icon: Truck,
    title: 'Mis entregas (Portal del mensajero)',
    roles: ['Mensajero'],
    summary: 'Portal exclusivo y móvil para cada mensajero: muestra en tiempo real únicamente las guías cargadas a su código.',
    steps: [
      'Al iniciar sesión con el correo creado desde el módulo Mensajeros, el mensajero entra directo a "Mis entregas".',
      'En "Pendientes" ve sus guías EN ZONA con dirección, zona y teléfono clicable para llamar al destinatario.',
      'Toca el botón verde (✓) para confirmar entrega y adjuntar la foto con la cámara del celular.',
      'Toca el botón rojo (↺) para reportar devolución eligiendo el motivo; una vez reportada, la guía se bloquea ("Devuelta · En revisión oficina") hasta que oficina la libere y reasigne.',
    ],
    notes: [
      ['Aislamiento total (RLS)', 'Por seguridad en Supabase, un mensajero nunca puede ver guías de otros mensajeros, ni clientes, ni facturación ni nómina.'],
      ['Tiempo real', 'Apenas oficina le carga nuevas guías en Distribución, aparecen solas sin recargar la página.'],
    ],
    faq: [
      ['¿Por qué el mensajero no tiene botón "Liberar"?', 'Por control de custodia: liberar implica devolver físicamente el paquete en bodega, por eso solo oficina puede marcar LIBERADO.'],
    ],
    tip: 'Cada mensajero puede abrir Mercurio desde el navegador de su celular con su propia cuenta.',
  },
  {
    id: 'clientes',
    moduleId: 'clientes',
    group: 'Gestión',
    icon: ContactRound,
    title: 'Clientes, precios y tarifas',
    roles: ['Admin', 'Operador', 'Facturación', 'Contabilidad'],
    summary: 'Administra empresas clientes, sus listas de precios y tablas de tarifas por tramos y peso.',
    steps: [
      'En "Directorio de clientes" crea cada cliente con solo 5 campos obligatorios (NIT, Razón social, Dirección, Municipio y Teléfono).',
      'Si el cliente maneja crédito (ej. 30 días), abre "+ Mostrar detalles adicionales" para configurar su plazo de pago y correos.',
      'En "Precios por cliente" y "Tarifas por cliente" selecciona el cliente directamente en el desplegable y define sus valores por tramo (tramos 2 y 3 son opcionales).',
    ],
    notes: [
      ['Registro rápido', 'También puedes crear clientes nuevos sin salir de Facturación usando el botón "+ Registrar cliente".'],
    ],
    faq: [
      ['¿Son obligatorios los 12 detalles adicionales del cliente?', 'No: quedan con valores por defecto (CONTADO, MENSUAL, 0 días) y puedes completarlos después si los necesitas.'],
    ],
    tip: 'Si configuras una tarifa en "Tarifas por cliente", podrás aplicarla en bloque a todas las guías del cliente antes de facturar.',
  },
  {
    id: 'agencias',
    moduleId: 'agencias',
    group: 'Gestión',
    icon: Building2,
    title: 'Agencias',
    roles: ['Admin'],
    summary: 'Registra las sedes físicas de tu empresa (ej. Sede Principal Quibdó, Agencia Medellín) y asigna usuarios a cada agencia.',
    steps: [
      'En "Agencias" crea cada sede u oficina operativa con nombre y descripción.',
      'En "Asignación de usuarios" vincula qué usuarios operan en cada código de agencia.',
    ],
    notes: [
      ['Sede inicial', 'La plataforma ya incluye "Sede Principal" precargada para empezar a operar de inmediato.'],
    ],
    faq: [
      ['¿Quién puede modificar Agencias?', 'Únicamente el rol Administrador.'],
    ],
    tip: 'Útil cuando tu empresa crece a varias oficinas o puntos de recepción.',
  },
  {
    id: 'mensajeros',
    moduleId: 'mensajeros',
    group: 'Gestión',
    icon: Truck,
    title: 'Mensajeros y Acceso web',
    roles: ['Admin', 'Operador', 'Contabilidad'],
    summary: 'Fuente única de datos de todo tu personal de reparto: zonas, precio base por entrega, plazo SLA y creación de su acceso web.',
    steps: [
      'Pulsa "+ Nuevo registro" para crear al mensajero con cédula, nombre, ciudad, zona principal (y zonas alternas 2 y 3), teléfono, Precio base y Días SLA.',
      'Una vez creado, haz clic en el ícono de llave en la columna "ACCESO WEB" para asignarle correo y contraseña temporal.',
      'Ese mensajero queda vinculado por su código (cod_mensa) y ya puede entrar a su portal "Mis entregas".',
    ],
    notes: [
      ['Precio base', 'Opcional: si se configura (ej. $25.000 o $2.500 por guía), la Nómina lo usa automáticamente cuando la guía tiene valor_mensa = 0.'],
      ['Días (plazo máx.)', 'Define cuántos días tiene el mensajero para entregar antes de que la guía aparezca vencida en Informes → Vencimientos (SLA).'],
    ],
    faq: [
      ['¿Por qué el acceso del mensajero se crea aquí y no en Usuarios y permisos?', 'Para no duplicar datos: aquí están todos los campos operativos del mensajero en legacy.mensajero, y en Usuarios y permisos solo activas o bloqueas su acceso si deja de trabajar.'],
    ],
    tip: 'Al seleccionar a este mensajero en Distribución, el sistema rellena automáticamente su Zona principal y muestra las zonas de su ciudad.',
  },
  {
    id: 'zonificacion',
    moduleId: 'zonificacion',
    group: 'Gestión',
    icon: MapPinned,
    title: 'Zonificación (1.122 municipios DANE)',
    roles: ['Admin', 'Operador'],
    summary: 'Catálogo oficial de toda Colombia (DIVIPOLA DANE), homologación de nombres y motor automático de asignación de zonas por dirección.',
    steps: [
      'Municipios y códigos DANE: consulta los 1.122 municipios de los 33 departamentos (incluido todo el Chocó) con búsqueda y paginación.',
      'Nombres homologados: mapea escrituras alternas o errores que llegan en Excel hacia el municipio oficial.',
      'Zonas y límites: define tus zonas/rutas por ciudad con rangos de calles y carreras (ej. CENTRO, NORTE, SUR).',
      'Pulsa el botón "Zonificar guías" arriba a la derecha para clasificar automáticamente las direcciones de tus envíos.',
    ],
    notes: [
      ['Conexión con Distribución', 'Las zonas que registres en "Zonas y límites" aparecen automáticamente como chips seleccionables en Distribución → Cargar a mensajero.'],
    ],
    faq: [
      ['¿Debo crear zonas para poder operar?', 'No es obligatorio para empezar; puedes agregar zonas al vuelo en Distribución, y crear reglas en Zonas y límites cuando quieras zonificación automática.'],
    ],
    tip: 'Estandarizar los municipios DANE evita reportes duplicados por tildes o abreviaturas.',
  },
  {
    id: 'facturacion',
    moduleId: 'facturacion',
    group: 'Administración',
    icon: ReceiptText,
    image: '/manual/facturacion.png',
    caption: 'Facturación manual y automática por cliente, fechas o remisión con impresión PDF.',
    title: 'Facturación',
    roles: ['Admin', 'Facturación', 'Contabilidad'],
    summary: 'Emite facturas oficiales con cálculo automático de subtotal, descuento, IVA y retefuente, ya sea manuales, desde guías o desde remisiones.',
    steps: [
      'Factura manual: pulsa "+ Nueva factura manual", elige el Cliente registrado (auto-rellena NIT, dirección y vencimiento) o créalo ahí mismo con "+ Registrar cliente", e ingresa montos.',
      'Facturación automática: entra a la segunda pestaña, elige Cliente, rango de fechas y opcionalmente Remisión. Si el cliente tiene tarifas, puedes pulsar "Aplicar tarifa".',
      'Decide si marcas "Facturar solo guías entregadas" (cobra solo entregas) o la dejas desmarcada (cobra todas las guías del periodo).',
      'Pulsa "Preliquidar", verifica el total y haz clic en "Generar factura". En "Facturas registradas" usa los íconos para Imprimir/PDF, ver detalle o editar.',
    ],
    notes: [
      ['Desde Órdenes y remisiones', 'También puedes facturar una remisión en 1 clic desde el ícono verde de factura en el módulo Órdenes y remisiones.'],
      ['Encabezado PDF', 'Toma automáticamente los datos fiscales configurados en Configuración → Datos de la empresa.'],
    ],
    faq: [
      ['¿La casilla "Solo guías entregadas" afecta a todos los clientes?', 'No: aplica únicamente a la preliquidación y factura que estás generando en ese momento.'],
    ],
    tip: 'Completa primero Configuración → Datos de la empresa para que el PDF de tus facturas salga con tu NIT, dirección y resolución DIAN.',
  },
  {
    id: 'contabilidad',
    moduleId: 'contabilidad',
    group: 'Administración',
    icon: BriefcaseBusiness,
    image: '/manual/contabilidad.png',
    caption: 'Nómina automática de mensajeros con regla en cascada y descuento de costos fijos.',
    title: 'Contabilidad y Nómina de mensajeros',
    roles: ['Admin', 'Contabilidad'],
    summary: 'Liquida pagos variables a mensajeros por periodo descontando costos fijos y genera cortes oficiales exportables a CSV.',
    steps: [
      'En "Cortes y costos fijos (tablas) → Costos fijos" registra descuentos fijos ($) o porcentuales (%) por mensajero (ej. datos, dotación, seguridad social).',
      'En "Liquidación automática de nómina" elige Fecha inicial, Fecha final y Mensajero (o todos).',
      'Marca "Liquidar solo guías entregadas" si solo pagas entregas efectivas, o desmárcala para pagar también las devoluciones gestionadas.',
      'Pulsa "Preliquidar nómina", revisa guías, entregadas, devoluciones, bruto, costos fijos y neto; luego pulsa "Generar corte" y "Exportar CSV".',
    ],
    notes: [
      ['Regla de valor en cascada', '1) Si la guía tiene Valor mensajero > 0 usa ese; 2) si no, usa el Precio base del mensajero; 3) si ambos son 0 (sueldo fijo), suma $0 sin error.'],
      ['Devoluciones completas', 'La columna DEVOLUCIONES cuenta tanto guías en DEVOLUCION como cerradas en RETORNO FISICO.'],
    ],
    faq: [
      ['¿Aquí se liquida la nómina de oficina?', 'No: este módulo es exclusivamente la nómina operativa por guías de los mensajeros.'],
    ],
    tip: 'Todas las vistas de Contabilidad (Liquidación, Cortes, Liquidación por guía y Costos fijos) están paginadas de a 5.',
  },
  {
    id: 'informes',
    moduleId: 'informes',
    group: 'Análisis',
    icon: FileBarChart,
    image: '/manual/informes.png',
    caption: '10 reportes SQL en tiempo real con filtros y exportación directa a CSV/Excel.',
    title: 'Informes operativos (10 reportes)',
    roles: ['Admin', 'Operador', 'Facturación', 'Contabilidad', 'Consulta'],
    summary: 'Diez reportes reales agregados en PostgreSQL para controlar ventas, entregas, SLA, cargues, evidencias y novedades.',
    steps: [
      'Elige cualquiera de las 10 pestañas: Estados e imágenes, Pendientes mensajero, Pendientes casillero, Vencimientos (SLA), Ventas diarias, Cargues vs. Descargues, Entregas sin imagen, Devoluciones sin motivo, Telemercadeo o Listado detallado.',
      'Ajusta el rango de fechas, cliente, mensajero o estado según el reporte.',
      'Pulsa "Exportar CSV" para abrir el reporte directamente en Excel con columnas separadas correctamente.',
    ],
    notes: [
      ['Valor cliente', 'Suma el campo Valor cliente ($) registrado en cada guía dentro del rango filtrado.'],
      ['Vencimientos (SLA)', 'Alerta automáticamente las guías abiertas que superan los días máximos configurados.'],
    ],
    faq: [
      ['¿Los 10 informes son en vivo?', 'Sí, todos consultan directamente PostgreSQL mediante la función mercurio_informe_operativo.'],
    ],
    tip: 'Revisa a diario "Entregas sin imagen" y "Vencimientos (SLA)" para mantener el servicio al día.',
  },
  {
    id: 'telemercadeo',
    moduleId: 'telemercadeo',
    group: 'Análisis',
    icon: PhoneCall,
    title: 'Telemercadeo (Seguimiento telefónico)',
    roles: ['Admin', 'Operador'],
    summary: 'Registra llamadas a destinatarios para rescatar entregas con novedad/devolución o hacer encuestas de calidad.',
    steps: [
      'Pulsa "+ Registrar llamada" y elige la guía en el desplegable: se rellenan solos Remitente, Municipio, Dirección, Teléfonos y Destinatario.',
      'Selecciona Tipo de gestión, Parentesco, chips ¿Llegó? / ¿A tiempo? y anota las observaciones o acuerdos de nueva entrega.',
      'Al guardar, el resumen queda registrado también automáticamente en "Acciones de telemercadeo" y en Informes → Telemercadeo.',
    ],
    notes: [
      ['Solo oficina', 'Pensado para personal de oficina/servicio al cliente para auditar calidad de entrega de manera independiente al mensajero.'],
    ],
    faq: [
      ['¿Es obligatorio usarlo en cada envío?', 'No: úsalo solo cuando necesites confirmar direcciones, rescatar devoluciones o auditar calidad telefónicamente.'],
    ],
    tip: 'Admite guías alfanuméricas (ej. MG12081196) y cuenta con paginación de a 5.',
  },
  {
    id: 'auditoria',
    moduleId: 'auditoria',
    group: 'Análisis',
    icon: ClipboardCheck,
    title: 'Auditoría operativa',
    roles: ['Admin', 'Facturación', 'Contabilidad', 'Consulta'],
    summary: 'Bitácora inmutable de cada acción ejecutada en la plataforma: quién hizo qué, sobre qué guía y a qué hora exacta.',
    steps: [
      'Usa el buscador para filtrar por correo del usuario, tipo de acción (CARGUE EN BLOQUE, PORTAL MENSAJERO, FACTURAR ORDEN, etc.) o número de guía.',
      'Navega con la paginación inferior (5, 10, 25 o 50 registros por página).',
    ],
    notes: [
      ['Inmutabilidad', 'Ningún usuario puede editar ni borrar registros de auditoría desde la aplicación.'],
    ],
    faq: [
      ['¿Qué acciones quedan registradas?', 'Ingresos, verificaciones, cargues, descargues, gestiones de mensajeros, cierres de retorno, despachos, facturas, cortes de nómina y cambios de usuarios.'],
    ],
    tip: 'Ideal para resolver dudas sobre quién cambió el estado de una guía o generó un documento.',
  },
  {
    id: 'usuarios',
    moduleId: 'usuarios',
    group: 'Sistema',
    icon: ShieldCheck,
    title: 'Usuarios y permisos (RBAC)',
    roles: ['Admin'],
    summary: 'Crea cuentas administrativas, asigna roles con permisos reforzados en Supabase y activa o bloquea accesos de mensajeros.',
    steps: [
      'Pestaña "Usuarios administrativos": pulsa "+ Nuevo usuario administrativo" para crear cuentas de Admin, Operador, Facturación, Contabilidad o Consulta.',
      'Cambia el rol o marca/desmarca "Activo" en cualquier fila y pulsa el ícono de guardar.',
      'Pestaña "Mensajeros con acceso": muestra los mensajeros habilitados desde el módulo Mensajeros para que puedas bloquearlos o reactivarlos en 1 clic.',
    ],
    notes: [
      ['Sesiones independientes', 'Cada pestaña del navegador mantiene su propia sesión (sessionStorage), permitiéndote probar un rol distinto en otra pestaña.'],
      ['Seguridad real', 'Las contraseñas nunca se almacenan en texto plano; todo corre sobre Supabase Auth y RLS.'],
    ],
    faq: [
      ['¿Si cambio el rol de un usuario cuándo aplica?', 'El usuario debe cerrar sesión y volver a entrar para recibir el nuevo token con su rol actualizado.'],
    ],
    tip: 'Recuerda: las cuentas de mensajeros siempre se crean desde el módulo Mensajeros (ícono de llave) para mantenerlos vinculados a su código.',
  },
  {
    id: 'configuracion',
    moduleId: 'configuracion',
    group: 'Sistema',
    icon: Settings2,
    image: '/manual/configuracion.png',
    caption: 'Formulario directo de Datos de la empresa y catálogo de motivos operativos.',
    title: 'Configuración',
    roles: ['Admin'],
    summary: 'Centraliza los datos fiscales de tu empresa, los motivos operativos de devolución y reglas de avisos.',
    steps: [
      'En "Datos de la empresa" llena los 7 campos (Razón social, NIT, Dirección, Ciudad, PBX, Régimen y Resolución DIAN) y pulsa "Guardar datos de empresa".',
      'En "Motivos operativos" administra las causales que aparecen en Distribución y en el portal de los mensajeros (13 motivos precargados).',
      'Opcionalmente configura "Variables de usuario", "Avisos automáticos" y "Correos automáticos por cliente".',
    ],
    notes: [
      ['Impacto directo en PDF', 'Lo que guardes en Datos de la empresa se imprime automáticamente en el encabezado de tus facturas.'],
    ],
    faq: [
      ['¿Debo llenar Variables de usuario o Avisos automáticos?', 'No es necesario para operar; son parámetros opcionales heredados.'],
    ],
    tip: 'Configura "Datos de la empresa" el primer día antes de emitir tus primeras facturas reales.',
  },
]

const LIFECYCLE_STAGES = [
  { label: '1. Ingreso', state: 'BASE DE DATOS', target: 'ingreso', tone: '#efedfd', color: '#5a48d6' },
  { label: '2. Verificación / Bodega', state: 'VERIFICADO', target: 'distribucion', tone: '#efedfd', color: '#5a48d6' },
  { label: '3. Salida (Local / Regional)', state: 'EN ZONA · DESPACHADO', target: 'despachos', tone: '#e0f2fe', color: '#0369a1' },
  { label: '4. Entrega / Devolución', state: 'MIS ENTREGAS · POD', target: 'mis_entregas', tone: '#e8f8ee', color: '#157347' },
  { label: '5. Retorno físico', state: 'RETORNO FISICO', target: 'devoluciones', tone: '#fef3c7', color: '#b45309' },
  { label: '6. Facturación y Nómina', state: 'FACTURA · CORTE', target: 'facturacion', tone: '#f3e8ff', color: '#7e22ce' },
]

const ROLE_MATRIX = [
  ['Administrador (admin)', 'Todos los módulos (22)', 'Total en todas las tablas y funciones'],
  ['Operador (operador)', 'Operación, Gestión, Informes, Telemercadeo', 'Operación completa; sin Facturación, Nómina, Agencias ni Usuarios'],
  ['Facturación (facturacion)', 'Resumen, Guías, Órdenes, Seguimiento, Clientes, Facturación, Informes, Auditoría', 'Facturas, órdenes, tarifas y precios'],
  ['Contabilidad (contabilidad)', 'Resumen, Guías, Seguimiento, Clientes, Mensajeros, Facturación, Contabilidad, Informes, Auditoría', 'Facturación, nómina automática y costos fijos'],
  ['Consulta (consulta)', 'Resumen, Guías, Seguimiento, Informes, Auditoría', 'Solo lectura en toda la plataforma'],
  ['Mensajero (mensajero)', 'Únicamente Mis entregas (sus guías asignadas)', 'Solo confirmar entrega (con foto) o devolución sobre sus propias guías'],
]

export function HelpCenter({ onNavigate }) {
  const [group, setGroup] = useState('Todos')
  const [term, setTerm] = useState('')
  const [selectedId, setSelectedId] = useState('ingreso')
  const [subTab, setSubTab] = useState('pasos') // 'pasos' | 'notas' | 'faq'
  const [viewMode, setViewMode] = useState('explorer') // 'explorer' | 'all'
  const [reviewed, setReviewed] = useState(() => new Set())
  const [zoomed, setZoomed] = useState(null)

  const groups = ['Todos', 'General', 'Operación', 'Mensajero', 'Gestión', 'Administración', 'Análisis', 'Sistema']

  const filtered = useMemo(() => MODULES_GUIDE.filter((m) => {
    if (group !== 'Todos' && m.group !== group) return false
    if (!term.trim()) return true
    const q = term.toLowerCase()
    return `${m.title} ${m.group} ${m.summary} ${m.steps.join(' ')} ${m.notes.map((n) => n.join(' ')).join(' ')} ${m.faq.map((f) => f.join(' ')).join(' ')} ${m.tip}`.toLowerCase().includes(q)
  }), [group, term])

  const active = filtered.find((m) => m.id === selectedId) || filtered[0] || MODULES_GUIDE[0]
  const ActiveIcon = active.icon

  const toggleReviewed = (id) => {
    setReviewed((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const jumpToModule = (id) => {
    setGroup('Todos')
    setTerm('')
    setSelectedId(id)
    setSubTab('pasos')
    setViewMode('explorer')
  }

  const progressPct = Math.round((reviewed.size / MODULES_GUIDE.length) * 100)

  return <>
    <div className="ops-heading">
      <div>
        <div className="eyebrow">CENTRO DE AYUDA · MANUAL INTERACTIVO MERCURIO WEB</div>
        <h1>Manual completo de la plataforma</h1>
        <p>Explora los {MODULES_GUIDE.length} módulos paso a paso, notas clave, preguntas frecuentes, flujo de estados y matriz de roles.</p>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className={`outline-button ${viewMode === 'all' ? 'active' : ''}`} onClick={() => setViewMode((v) => v === 'explorer' ? 'all' : 'explorer')}>
          <Layers size={14} />{viewMode === 'explorer' ? 'Ver manual completo' : 'Modo explorador'}
        </button>
        <button type="button" className="outline-button" onClick={() => { setViewMode('all'); setTimeout(() => window.print(), 120) }}>
          <Printer size={14} />Imprimir / PDF
        </button>
      </div>
    </div>

    <section className="panel ops-list-panel" style={{ padding: 18, marginBottom: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="chip-group">
          {groups.map((g) => <button key={g} type="button" className={`chip ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{g}</button>)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="smart-pill" title="Marca los módulos que ya revisaste">
            <Sparkles size={11} /> Progreso: {reviewed.size}/{MODULES_GUIDE.length} ({progressPct}%)
          </span>
          <label className="ops-search" style={{ width: 'min(260px, 100%)' }}>
            <Search size={15} />
            <input aria-label="Buscar en el manual" placeholder="Buscar módulo, botón o duda…" value={term} onChange={(e) => setTerm(e.target.value)} />
          </label>
        </div>
      </div>

      <div className="form-section" style={{ marginBottom: 0 }}>
        <div className="form-section-head">
          <span className="form-section-title"><BookOpen size={13} />Ciclo interactivo de un envío (haz clic en cualquier etapa)</span>
          <span className="smart-pill">Hora oficial: America/Bogota</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          {LIFECYCLE_STAGES.map((st, idx) => (
            <span key={st.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                onClick={() => jumpToModule(st.target)}
                style={{
                  border: active.id === st.target && viewMode === 'explorer' ? `1.5px solid ${st.color}` : '1px solid transparent',
                  background: st.tone,
                  color: st.color,
                  borderRadius: 999,
                  padding: '5px 11px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  lineHeight: 1.2,
                }}
                title={`Ir a la guía de ${st.label}`}
              >
                <span>{st.label}</span>
                <small style={{ fontSize: 9, fontWeight: 500, opacity: 0.85 }}>{st.state}</small>
              </button>
              {idx < LIFECYCLE_STAGES.length - 1 && <ArrowRight size={13} style={{ color: '#9ca3af' }} />}
            </span>
          ))}
        </div>
      </div>
    </section>

    {filtered.length === 0 ? (
      <section className="panel ops-list-panel">
        <div className="ops-empty">
          <strong>No encontramos módulos con "{term}"</strong>
          <span>Prueba con palabras como guía, devolución, despacho, mensajero, nómina, factura o DANE.</span>
        </div>
      </section>
    ) : viewMode === 'explorer' ? (
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(230px, 280px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <aside className="panel ops-list-panel" style={{ padding: 10, maxHeight: '72vh', overflowY: 'auto' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#7a8299', padding: '4px 8px 8px', letterSpacing: '.06em' }}>
            MÓDULOS ({filtered.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {filtered.map((m) => {
              const Icon = m.icon
              const isSelected = active.id === m.id
              const isDone = reviewed.has(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setSelectedId(m.id); setSubTab('pasos') }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: isSelected ? '1px solid #cfc8fa' : '1px solid transparent',
                    background: isSelected ? '#f4f2ff' : 'transparent',
                    color: isSelected ? '#4c3bc4' : '#344054',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: isSelected ? 700 : 500,
                  }}
                >
                  <Icon size={15} style={{ flexShrink: 0, color: isSelected ? '#7967eb' : '#7b849b' }} />
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</span>
                  {isDone && <Check size={13} style={{ color: '#16a34a', flexShrink: 0 }} />}
                </button>
              )
            })}
          </div>
        </aside>

        <article className="panel ops-list-panel" style={{ padding: 22 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span className="ops-icon" style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0 }}><ActiveIcon size={20} /></span>
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  <span className="smart-pill">{active.group}</span>
                  {active.roles.map((r) => <span key={r} className="bulk-pill doc" style={{ fontSize: 10 }}>{r}</span>)}
                </div>
                <h2 style={{ margin: '2px 0 4px', fontSize: 18, color: '#1d2332' }}>{active.title}</h2>
                <p style={{ margin: 0, fontSize: 12.5, color: '#5a6275', lineHeight: 1.5 }}>{active.summary}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="outline-button" onClick={() => toggleReviewed(active.id)}>
                <Check size={14} style={{ color: reviewed.has(active.id) ? '#16a34a' : undefined }} />
                {reviewed.has(active.id) ? 'Revisado' : 'Marcar revisado'}
              </button>
              {active.moduleId !== 'mis_entregas' && (
                <button type="button" className="primary-button" onClick={() => onNavigate(active.moduleId)}>
                  Abrir módulo <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="dist-tabs" role="tablist" aria-label="Detalle del módulo" style={{ marginBottom: 14 }}>
            <button type="button" role="tab" aria-selected={subTab === 'pasos'} className={`dist-tab ${subTab === 'pasos' ? 'active' : ''}`} onClick={() => setSubTab('pasos')}>
              Paso a paso ({active.steps.length})
            </button>
            <button type="button" role="tab" aria-selected={subTab === 'notas'} className={`dist-tab ${subTab === 'notas' ? 'active' : ''}`} onClick={() => setSubTab('notas')}>
              Notas y campos clave ({active.notes.length})
            </button>
            <button type="button" role="tab" aria-selected={subTab === 'faq'} className={`dist-tab ${subTab === 'faq' ? 'active' : ''}`} onClick={() => setSubTab('faq')}>
              <HelpCircle size={13} />Preguntas frecuentes ({active.faq.length})
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: active.image ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 18, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {subTab === 'pasos' && (
                <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 9 }}>
                  {active.steps.map((s, i) => (
                    <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 9, background: '#fafbfe', border: '1px solid #eceef6', fontSize: 12.5, color: '#272c3a', lineHeight: 1.5 }}>
                      <span style={{ width: 22, height: 22, borderRadius: 999, background: '#7967eb', color: '#fff', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', flexShrink: 0 }}>{i + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              )}
              {subTab === 'notas' && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {active.notes.map(([k, v]) => (
                    <div key={k} style={{ padding: '10px 12px', borderRadius: 9, background: '#fafbfe', border: '1px solid #eceef6' }}>
                      <strong style={{ display: 'block', fontSize: 12, color: '#4c3bc4', marginBottom: 3 }}>{k}</strong>
                      <span style={{ fontSize: 12, color: '#475467', lineHeight: 1.5 }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
              {subTab === 'faq' && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {active.faq.map(([q, a]) => (
                    <div key={q} style={{ padding: '10px 12px', borderRadius: 9, background: '#fafbfe', border: '1px solid #eceef6' }}>
                      <strong style={{ display: 'block', fontSize: 12, color: '#1d2332', marginBottom: 3 }}>{q}</strong>
                      <span style={{ fontSize: 12, color: '#475467', lineHeight: 1.5 }}>{a}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="ops-success" style={{ marginTop: 4 }}><strong>Recomendación:</strong>&nbsp;{active.tip}</div>
            </div>

            {active.image && (
              <figure style={{ margin: 0, border: '1px solid #e6e8f0', borderRadius: 10, overflow: 'hidden', background: '#fafbfe' }}>
                <div style={{ position: 'relative', cursor: 'zoom-in' }} onClick={() => setZoomed(active)}>
                  <img src={active.image} alt={active.caption} loading="lazy" style={{ width: '100%', display: 'block', maxHeight: 270, objectFit: 'cover', objectPosition: 'top left' }} />
                  <span style={{ position: 'absolute', right: 8, bottom: 8, background: '#11172ccc', color: '#fff', borderRadius: 999, padding: '4px 9px', fontSize: 10, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <ZoomIn size={12} />Ampliar captura
                  </span>
                </div>
                <figcaption style={{ padding: '8px 12px', fontSize: 11, color: '#667085', borderTop: '1px solid #eceef5' }}>{active.caption}</figcaption>
              </figure>
            )}
          </div>
        </article>
      </div>
    ) : (
      <div style={{ display: 'grid', gap: 14 }}>
        {filtered.map((m) => (
          <article key={m.id} className="panel ops-list-panel" style={{ padding: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <div>
                <span className="smart-pill" style={{ marginRight: 6 }}>{m.group}</span>
                <strong style={{ fontSize: 15, color: '#1d2332' }}>{m.title}</strong>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#5a6275' }}>{m.summary}</p>
              </div>
              {m.moduleId !== 'mis_entregas' && (
                <button type="button" className="outline-button" onClick={() => onNavigate(m.moduleId)}>Abrir <ArrowRight size={13} /></button>
              )}
            </div>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
              {m.steps.map((s, i) => (
                <li key={i} style={{ display: 'flex', gap: 8, fontSize: 12, color: '#344054', lineHeight: 1.45 }}>
                  <CheckCircle2 size={14} style={{ color: '#7967eb', flexShrink: 0, marginTop: 2 }} />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            <div className="ops-success" style={{ marginTop: 10 }}><strong>Nota:</strong>&nbsp;{m.tip}</div>
          </article>
        ))}
      </div>
    )}

    <section className="panel ops-list-panel" style={{ marginTop: 16 }}>
      <div className="ops-list-toolbar">
        <div className="ops-count"><span className="ops-icon"><ShieldCheck size={17} /></span><span><strong>Matriz de roles y permisos (6 roles RBAC)</strong></span></div>
        <span style={{ fontSize: 11, color: '#667085' }}>Aplicado en interfaz y base de datos (RLS en Supabase)</span>
      </div>
      <div className="table-wrap">
        <table className="ops-table">
          <thead><tr>{['ROL', 'MÓDULOS VISIBLES', 'PERMISOS EN BASE DE DATOS (RLS)'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{ROLE_MATRIX.map((r) => <tr key={r[0]}><td><strong>{r[0]}</strong></td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="ops-list-footer">
        <span>Atajos: <strong>?</strong> abre/cierra este manual · <strong>Ctrl+K</strong> buscador global · <strong>ESC</strong> cierra modales · Íconos <strong>?</strong> en cada módulo</span>
        <span>Mercurio Web · {MODULES_GUIDE.length} módulos documentados</span>
      </div>
    </section>

    {zoomed && <div className="ops-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setZoomed(null) }}>
      <section className="ops-dialog" style={{ maxWidth: 960, padding: 14 }} role="dialog" aria-modal="true" aria-label={zoomed.title}>
        <div className="dialog-heading" style={{ marginBottom: 10 }}>
          <div><span className="eyebrow">{zoomed.group.toUpperCase()}</span><h2 style={{ fontSize: 15 }}>{zoomed.title}</h2></div>
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={() => setZoomed(null)}><X size={18} /></button>
        </div>
        <img src={zoomed.image} alt={zoomed.caption} style={{ width: '100%', borderRadius: 8, border: '1px solid #e6e8f0' }} />
        <p style={{ margin: '8px 0 0', fontSize: 12, color: '#667085' }}>{zoomed.caption}</p>
      </section>
    </div>}
  </>
}
