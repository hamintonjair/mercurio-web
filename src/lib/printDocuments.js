// Generador de documentos imprimibles / PDF (Guías con código de barras Code-39, Planillas de cargue y Facturas)

const CODE39 = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn',
  F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn',
  P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '$': 'nwnwnwnnn',
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
}

function money(value) {
  return Number(value || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
}

function barcodeSvg(text) {
  const clean = `*${String(text || '').toUpperCase().replace(/[^0-9A-Z\-. /+%$]/g, '')}*`
  const narrow = 1.6
  const wide = 4
  const height = 46
  let x = 6
  const rects = []
  for (const ch of clean) {
    const pattern = CODE39[ch] || CODE39['-']
    for (let i = 0; i < pattern.length; i += 1) {
      const w = pattern[i] === 'w' ? wide : narrow
      if (i % 2 === 0) rects.push(`<rect x="${x.toFixed(1)}" y="0" width="${w}" height="${height}" fill="#111"/>`)
      x += w
    }
    x += narrow
  }
  const width = Math.ceil(x + 6)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + 16}" viewBox="0 0 ${width} ${height + 16}" role="img" aria-label="Código de barras ${esc(text)}">${rects.join('')}<text x="${width / 2}" y="${height + 13}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#111">${esc(text)}</text></svg>`
}

function openPrintWindow(title, bodyHtml) {
  const win = window.open('', '_blank', 'width=920,height=720')
  if (!win) {
    window.alert('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para este sitio e intenta de nuevo.')
    return false
  }
  win.document.open()
  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/><title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; margin: 20px; font-size: 12px; }
    .toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 16px; }
    .toolbar button { padding: 7px 14px; border-radius: 6px; border: 1px solid #d0d5dd; background: #fff; font-weight: 600; cursor: pointer; }
    .toolbar button.primary { background: #7967eb; border-color: #7967eb; color: #fff; }
    .sheet { border: 1.5px solid #1f2937; border-radius: 8px; padding: 18px; max-width: 820px; margin: 0 auto; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #e5e7eb; padding-bottom: 12px; margin-bottom: 14px; gap: 16px; }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
    .brand span { color: #7967eb; }
    .muted { color: #6b7280; font-size: 11px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .box { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
    .box h3 { margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b7280; }
    .box p { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; font-size: 11px; }
    th { background: #f3f4f6; font-weight: 700; text-transform: uppercase; font-size: 10px; }
    .num { text-align: right; }
    .totals { width: 280px; margin-left: auto; margin-top: 12px; }
    .totals td { border: none; border-bottom: 1px solid #e5e7eb; padding: 5px 6px; }
    .totals tr.grand td { font-size: 14px; font-weight: 800; border-top: 2px solid #111827; border-bottom: none; padding-top: 8px; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; }
    .sign-line { border-top: 1px solid #374151; padding-top: 6px; font-size: 11px; color: #4b5563; }
    @media print { .toolbar { display: none; } body { margin: 0; } .sheet { border: none; max-width: none; } }
  </style></head><body>
  <div class="toolbar"><button onclick="window.close()">Cerrar</button><button class="primary" onclick="window.print()">Imprimir / Guardar PDF</button></div>
  ${bodyHtml}
  </body></html>`)
  win.document.close()
  return true
}

export function printGuideLabel(guide, clientName = '') {
  return printGuideBatch([guide], clientName ? { [guide.cod_cliente]: clientName } : {})
}

export function printGuideBatch(guides = [], clientMap = {}) {
  const list = guides.slice(0, 100)
  if (!list.length) return false
  const html = list.map((guide, idx) => {
    const clientName = clientMap[guide.cod_cliente] || ''
    return `<section class="sheet" style="${idx > 0 ? 'margin-top:18px;page-break-inside:avoid;' : 'page-break-inside:avoid;'}">
      <div class="head">
        <div>
          <div class="brand">mercurio<span>.</span></div>
          <div class="muted">Comprobante / Guía de Envío</div>
          <p style="margin:6px 0 0"><strong>Fecha ingreso:</strong> ${esc(guide.fechaingreso || '—')} &nbsp;·&nbsp; <strong>Estado:</strong> ${esc(guide.estado || 'BASE DE DATOS')}</p>
          <p style="margin:2px 0 0"><strong>Remisión:</strong> ${esc(guide.remision ?? '0')} &nbsp;·&nbsp; <strong>Orden:</strong> ${esc(guide.orden || 'SIN ORDEN')} &nbsp;·&nbsp; <strong>Zona:</strong> ${esc(guide.zona || '0')}</p>
        </div>
        <div style="text-align:right">${barcodeSvg(guide.guia)}</div>
      </div>
      <div class="grid">
        <div class="box">
          <h3>Remitente / Cliente</h3>
          <p><strong>${esc(guide.remitente || clientName || 'SIN NOMBRE')}</strong></p>
          ${clientName ? `<p class="muted">Cliente: ${esc(clientName)} (${esc(guide.cod_cliente || 0)})</p>` : ''}
          <p><strong>Producto:</strong> ${esc(guide.producto || 'SIN DATOS')}</p>
          <p><strong>Tipo / Prioridad:</strong> ${esc(guide.tipo || 'Estándar')} · ${esc(guide.prioridad || 'Normal')}</p>
        </div>
        <div class="box">
          <h3>Destinatario</h3>
          <p><strong>${esc(guide.destinatario || 'SIN NOMBRE')}</strong></p>
          <p>${esc(guide.direccion || 'SIN DIRECCION')}</p>
          <p>${esc([guide.municipio, guide.departamento].filter(Boolean).join(' · ') || guide.ciudad || '—')} (DANE ${esc(guide.codigo_dane || '00000')})</p>
          <p><strong>Tel:</strong> ${esc(guide.telefono || '—')} &nbsp;·&nbsp; <strong>ID:</strong> ${esc(guide.id_destinatario || '—')}</p>
        </div>
      </div>
      <table>
        <thead><tr><th>Peso</th><th>Valor cliente</th><th>Observación</th></tr></thead>
        <tbody><tr><td>${esc(guide.peso ?? 0)} kg</td><td>${money(guide.valor_cliente)}</td><td>${esc(guide.comentario1 || '—')}</td></tr></tbody>
      </table>
      <div class="sign-grid">
        <div class="sign-line">Firma de recibido · Nombre y Cédula</div>
        <div class="sign-line">Fecha y hora de entrega · Sello</div>
      </div>
    </section>`
  }).join('')
  return openPrintWindow(list.length === 1 ? `Guía ${list[0].guia}` : `Lote de ${list.length} guías`, html)
}

export function printCourierManifest({ documentNumber, courierName, rows }) {
  const today = new Date().toLocaleString('es-CO')
  const html = `<section class="sheet">
    <div class="head">
      <div>
        <div class="brand">mercurio<span>.</span></div>
        <div class="muted">Planilla de Cargue a Mensajero</div>
        <p style="margin:6px 0 0"><strong>Mensajero:</strong> ${esc(courierName || '—')}</p>
        <p style="margin:2px 0 0"><strong>Impresión:</strong> ${esc(today)} &nbsp;·&nbsp; <strong>Total guías:</strong> ${rows.length}</p>
      </div>
      <div style="text-align:right">
        <div style="font-size:16px;font-weight:800">Documento #${esc(documentNumber)}</div>
        ${barcodeSvg(`CARGUE-${documentNumber}`)}
      </div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Guía</th><th>Destinatario</th><th>Dirección</th><th>Ciudad</th><th>Firma / Novedad</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td><strong>${esc(r.guia)}</strong></td><td>${esc(r.destinatario || '—')}</td><td>${esc(r.direccion || '—')}</td><td>${esc(r.ciudad || '—')}</td><td style="min-width:130px"></td></tr>`).join('')}</tbody>
    </table>
    <div class="sign-grid">
      <div class="sign-line">Recibe mensajero: ${esc(courierName || '')}</div>
      <div class="sign-line">Despacha operaciones · Fecha y hora</div>
    </div>
  </section>`
  return openPrintWindow(`Planilla Cargue #${documentNumber}`, html)
}

function cleanCompanyField(...candidates) {
  for (const raw of candidates) {
    const val = String(raw ?? '').trim()
    if (!val) continue
    if (/^(0|n\/a|na|sin especificar|sin datos|sin direccion|-)$/i.test(val)) continue
    return val
  }
  return ''
}

export function printInvoiceDocument(invoice, lines = [], company = {}) {
  const detailRows = lines.length ? lines : [{ descripcion: invoice.concepto || 'Servicios de mensajería', cantidad: 1, valor: invoice.subtotal, iva: invoice.iva, total: invoice.total }]
  const companyName = cleanCompanyField(company.nombre)
  const companyNit = cleanCompanyField(company.nit, invoice.nit_empresa)
  const companyRegimen = cleanCompanyField(company.regimen, invoice.regimen_empresa)
  const companyAddress = cleanCompanyField(company.direccion, invoice.direccion_empresa)
  const companyCity = cleanCompanyField(company.ciudad, invoice.ciudad_empresa)
  const companyPhone = cleanCompanyField(company.pbx, invoice.pbx_empresa)
  const companyEmail = cleanCompanyField(company.correo)
  const companyResolution = cleanCompanyField(company.resolucion, invoice.resolucion_empresa)
  const nitLine = [companyNit ? `NIT: ${companyNit}` : '', companyRegimen].filter(Boolean).join(' · ')
  const contactLine = [companyAddress, companyCity, companyPhone ? `Tel: ${companyPhone}` : '', companyEmail].filter(Boolean).join(' · ')

  const html = `<section class="sheet">
    <div class="head">
      <div>
        <div class="brand">${companyName ? `${esc(companyName)}<span>.</span>` : 'mercurio<span>.</span>'}</div>
        <div class="muted">Factura de Venta / Cuenta de Cobro</div>
        ${nitLine ? `<p class="muted" style="margin:6px 0 0">${esc(nitLine)}</p>` : ''}
        ${contactLine ? `<p class="muted" style="margin:2px 0 0">${esc(contactLine)}</p>` : ''}
      </div>
      <div style="text-align:right">
        <div style="font-size:18px;font-weight:800">FACTURA #${esc(invoice.id)}</div>
        <p style="margin:4px 0 0"><strong>Fecha:</strong> ${esc(invoice.fecha_factura || '—')}</p>
        <p style="margin:2px 0 0"><strong>Vencimiento:</strong> ${esc(invoice.fecha_vencimiento || '—')}</p>
        <p style="margin:2px 0 0"><strong>Forma de pago:</strong> ${esc(invoice.forma_pago || 'CREDITO')}</p>
      </div>
    </div>
    <div class="box" style="margin-bottom:14px">
      <h3>Datos del cliente</h3>
      <p><strong>${esc(invoice.cliente || '—')}</strong> &nbsp;·&nbsp; <strong>NIT:</strong> ${esc(invoice.nit || '—')}</p>
      <p>${esc(invoice.direccion || '—')} · ${esc(invoice.ciudad || '—')} · Tel: ${esc(invoice.telefono || '—')}</p>
      ${invoice.concepto ? `<p style="margin-top:6px"><strong>Concepto:</strong> ${esc(invoice.concepto)}</p>` : ''}
    </div>
    <table>
      <thead><tr><th>Descripción</th><th class="num">Cant.</th><th class="num">Valor unit.</th><th class="num">IVA</th><th class="num">Total</th></tr></thead>
      <tbody>${detailRows.map((l) => `<tr><td>${esc(l.descripcion)}</td><td class="num">${esc(l.cantidad)}</td><td class="num">${money(l.valor)}</td><td class="num">${money(l.iva)}</td><td class="num"><strong>${money(l.total)}</strong></td></tr>`).join('')}</tbody>
    </table>
    <table class="totals">
      <tbody>
        <tr><td>Subtotal</td><td class="num">${money(invoice.subtotal)}</td></tr>
        <tr><td>Descuento</td><td class="num">-${money(invoice.descuento)}</td></tr>
        <tr><td>IVA</td><td class="num">${money(invoice.iva)}</td></tr>
        <tr><td>Retefuente</td><td class="num">-${money(invoice.retefuente)}</td></tr>
        <tr class="grand"><td>TOTAL A PAGAR</td><td class="num">${money(invoice.total)}</td></tr>
      </tbody>
    </table>
    ${invoice.valor_letra ? `<p style="margin-top:10px"><strong>Son:</strong> ${esc(invoice.valor_letra)}</p>` : ''}
    ${companyResolution ? `<p class="muted" style="margin-top:12px">${esc(companyResolution)}</p>` : ''}
    <div class="sign-grid">
      <div class="sign-line">Elaboró: ${esc(invoice.usuario || companyName || 'Mercurio')}</div>
      <div class="sign-line">Aceptada / Recibida · Firma y sello</div>
    </div>
  </section>`
  return openPrintWindow(`Factura #${invoice.id}`, html)
}
