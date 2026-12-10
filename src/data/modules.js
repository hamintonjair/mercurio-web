import {
  Activity, Archive, BarChart3, Boxes, BriefcaseBusiness, Building2,
  ClipboardCheck, ContactRound, Database, FileBarChart, FileClock, FileText,
  Gauge, MapPinned, Map, PackageCheck, PackageSearch, ReceiptText,
  Route, Settings2, ShieldCheck, Truck, UsersRound,
} from 'lucide-react'

export const modules = [
  { id: 'mis_entregas', label: 'Mis entregas', icon: Truck, group: 'MI RUTA' },
  { id: 'inicio', label: 'Resumen', icon: Gauge, group: 'GENERAL' },
  { id: 'ingreso', label: 'Ingreso de envíos', icon: PackageSearch, group: 'OPERACIÓN', badge: '03' },
  { id: 'bases', label: 'Carga de bases', icon: Database, group: 'OPERACIÓN' },
  { id: 'guias', label: 'Guías y manifiestos', icon: FileText, group: 'OPERACIÓN' },
  { id: 'ordenes', label: 'Órdenes y remisiones', icon: Archive, group: 'OPERACIÓN' },
  { id: 'distribucion', label: 'Distribución', icon: Route, group: 'OPERACIÓN' },
  { id: 'despachos', label: 'Despachos', icon: Boxes, group: 'OPERACIÓN' },
  { id: 'devoluciones', label: 'Devolución física', icon: PackageCheck, group: 'OPERACIÓN' },
  { id: 'planillado', label: 'Planillado de cargue', icon: FileClock, group: 'OPERACIÓN' },
  { id: 'seguimiento', label: 'Seguimiento', icon: Activity, group: 'OPERACIÓN' },
  { id: 'entregas', label: 'Prueba de entrega', icon: PackageCheck, group: 'OPERACIÓN' },
  { id: 'clientes', label: 'Clientes', icon: ContactRound, group: 'GESTIÓN' },
  { id: 'agencias', label: 'Agencias', icon: Building2, group: 'GESTIÓN' },
  { id: 'mensajeros', label: 'Mensajeros', icon: Truck, group: 'GESTIÓN' },
  { id: 'zonificacion', label: 'Zonificación', icon: MapPinned, group: 'GESTIÓN' },
  { id: 'facturacion', label: 'Facturación', icon: ReceiptText, group: 'ADMINISTRACIÓN' },
  { id: 'contabilidad', label: 'Contabilidad', icon: BriefcaseBusiness, group: 'ADMINISTRACIÓN' },
  { id: 'informes', label: 'Informes', icon: FileBarChart, group: 'ANÁLISIS' },
  { id: 'telemercadeo', label: 'Telemercadeo', icon: ContactRound, group: 'ANÁLISIS' },
  { id: 'auditoria', label: 'Auditoría operativa', icon: ClipboardCheck, group: 'ANÁLISIS' },
  { id: 'usuarios', label: 'Usuarios y permisos', icon: ShieldCheck, group: 'SISTEMA' },
  { id: 'configuracion', label: 'Configuración', icon: Settings2, group: 'SISTEMA' },
]

export const roleModuleMap = {
  admin: ['inicio', 'ingreso', 'bases', 'guias', 'ordenes', 'distribucion', 'despachos', 'devoluciones', 'planillado', 'seguimiento', 'entregas', 'clientes', 'agencias', 'mensajeros', 'zonificacion', 'facturacion', 'contabilidad', 'informes', 'telemercadeo', 'auditoria', 'usuarios', 'configuracion'],
  operador: ['inicio', 'ingreso', 'bases', 'guias', 'ordenes', 'distribucion', 'despachos', 'devoluciones', 'planillado', 'seguimiento', 'entregas', 'clientes', 'mensajeros', 'zonificacion', 'informes', 'telemercadeo'],
  operator: ['inicio', 'ingreso', 'bases', 'guias', 'ordenes', 'distribucion', 'despachos', 'devoluciones', 'planillado', 'seguimiento', 'entregas', 'clientes', 'mensajeros', 'zonificacion', 'informes', 'telemercadeo'],
  facturacion: ['inicio', 'guias', 'ordenes', 'seguimiento', 'clientes', 'facturacion', 'informes', 'auditoria'],
  contabilidad: ['inicio', 'guias', 'seguimiento', 'clientes', 'mensajeros', 'facturacion', 'contabilidad', 'informes', 'auditoria'],
  accounting: ['inicio', 'guias', 'seguimiento', 'clientes', 'mensajeros', 'facturacion', 'contabilidad', 'informes', 'auditoria'],
  consulta: ['inicio', 'guias', 'seguimiento', 'informes', 'auditoria'],
  viewer: ['inicio', 'guias', 'seguimiento', 'informes', 'auditoria'],
  mensajero: ['mis_entregas'],
}

export function canAccessModule(role, moduleId) {
  if (!role) return moduleId !== 'mis_entregas'
  const allowed = roleModuleMap[role]
  return allowed ? allowed.includes(moduleId) : ['inicio', 'seguimiento'].includes(moduleId)
}

export const shipments = [
  { id: 'MG-084291', recipient: 'María Fernanda López', destination: 'Medellín · El Poblado', service: 'Entrega prioritaria', status: 'En reparto', initials: 'ML', tone: 'violet', time: '09:42' },
  { id: 'MG-084290', recipient: 'Andrés Felipe Torres', destination: 'Cali · San Fernando', service: 'Paquetería', status: 'En tránsito', initials: 'AT', tone: 'blue', time: '09:38' },
  { id: 'MG-084289', recipient: 'Valentina Ramírez', destination: 'Bogotá · Chapinero', service: 'Documentos', status: 'Entregado', initials: 'VR', tone: 'green', time: '09:26' },
  { id: 'MG-084288', recipient: 'Carlos Eduardo Ruiz', destination: 'Barranquilla · Centro', service: 'Paquetería', status: 'Novedad', initials: 'CR', tone: 'orange', time: '09:11' },
  { id: 'MG-084287', recipient: 'Laura Camila Gómez', destination: 'Bucaramanga · Cabecera', service: 'Entrega prioritaria', status: 'En reparto', initials: 'LG', tone: 'pink', time: '08:54' },
]

export const bars = [
  { day: 'Lun', ingreso: 46, entrega: 35 }, { day: 'Mar', ingreso: 59, entrega: 44 },
  { day: 'Mié', ingreso: 48, entrega: 50 }, { day: 'Jue', ingreso: 72, entrega: 53 },
  { day: 'Vie', ingreso: 64, entrega: 56 }, { day: 'Sáb', ingreso: 38, entrega: 29 },
  { day: 'Dom', ingreso: 22, entrega: 18 },
]
