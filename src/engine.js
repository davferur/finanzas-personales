// Motor financiero: funciones puras, sin interfaz ni red. Se prueba con `npm test`.
export const EMPRESA = "PubliFuturo"; // valor histórico de la columna `ambito`; se muestra como "Empresa"
export const PERSONAL = "Personal";
export const CAT_GASTO = ["Alimentación", "Vivienda", "Transporte", "Servicios", "Suscripciones", "Educación", "Salud", "Entretenimiento", "Compras", "Nómina y equipo", "Publicidad", "Software", "Impuestos", "Negocios", "Otros"];
export const CAT_INGRESO = ["Desarrollo web", "Asesorías", "Pauta y campañas", "Contenido y videos", "Ventas", "Comisiones", "Salario", "Otros ingresos"];
export const FRECUENCIAS = ["Mensual", "Quincenal", "Semanal", "Anual", "Único"];

const p2 = (n) => String(n).padStart(2, "0");
// Fecha LOCAL. toISOString() usa UTC y en Colombia, después de las 7 p. m., devuelve el día siguiente.
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = (s) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const mes = (s) => s.slice(0, 7);
export const addMes = (ym, n) => { const [y, m] = ym.split("-").map(Number); return mes(iso(new Date(y, m - 1 + n, 1))); };
const diaEnMes = (ym, dia) => { const [y, m] = ym.split("-").map(Number); return `${ym}-${p2(Math.min(dia, new Date(y, m, 0).getDate()))}`; };
const finMes = (ym) => diaEnMes(ym, 31);

export const enAmbito = (x, a) => a === "Todos" || (x.ambito || PERSONAL) === a;
export const sum = (l, f) => l.reduce((t, x) => t + f(x), 0);

/** Efecto de un movimiento sobre una cuenta. */
export function efecto(m, cuenta) {
  const v = Number(m.monto);
  if (m.tipo === "transferencia") return (m.cuenta_destino === cuenta ? v : 0) - (m.cuenta === cuenta ? v : 0);
  if (m.cuenta !== cuenta) return 0;
  return m.tipo === "ingreso" ? v : -v;
}
export const saldoCuenta = (c, movs) => Number(c.saldo_inicial || 0) + sum(movs, (m) => efecto(m, c.nombre));

/** Fechas de vencimiento de un pago fijo entre dos días, ambos incluidos. */
export function vencimientos(f, desde, hasta) {
  const frec = f.frecuencia || "Mensual", dia = f.dia_pago || 1;
  const inicio = f.fecha_inicio || (f.created_at || desde).slice(0, 10);
  const out = [];
  if (frec === "Único") {
    let v = diaEnMes(mes(inicio), dia);
    if (v < inicio) v = diaEnMes(addMes(mes(inicio), 1), dia);
    out.push(v);
  } else if (frec === "Semanal" && f.fecha_inicio) {
    for (let v = f.fecha_inicio; v <= hasta; v = addDays(v, 7)) out.push(v);
  } else {
    for (let ym = mes(desde); ym <= mes(hasta); ym = addMes(ym, 1)) {
      if (frec === "Anual" && Number(ym.slice(5)) !== (f.mes_pago || Number(inicio.slice(5, 7)))) continue;
      out.push(diaEnMes(ym, dia));
      if (frec === "Quincenal") out.push(diaEnMes(ym, dia > 15 ? dia - 15 : dia + 15));
      if (frec === "Semanal") for (let d = dia + 7; d <= Number(finMes(ym).slice(8)); d += 7) out.push(diaEnMes(ym, d));
    }
  }
  return out.sort().filter((v) => v >= inicio && v >= desde && v <= hasta);
}

/** Pagos fijos y cuotas de deuda, con su estado. Un pago queda hecho cuando existe su movimiento. */
export function pagos(db, ambito, desde, hasta, hoy) {
  const hechos = new Set(db.movimientos.filter((m) => m.fijo_id).map((m) => m.fijo_id + "|" + m.periodo));
  const out = [];
  for (const f of db.gastos_fijos.filter((x) => enAmbito(x, ambito)))
    for (const v of vencimientos(f, desde, hasta)) {
      const pagado = hechos.has(f.id + "|" + v) || f.pagado_mes === mes(v) || (f.frecuencia === "Único" && !!f.pagado_mes);
      out.push({ clase: "fijo", ref: f, id: f.id + v, nombre: f.nombre, monto: Number(f.monto), fecha: v, categoria: f.categoria, ambito: f.ambito, estado: pagado ? "Pagado" : v < hoy ? "Vencido" : "Pendiente" });
    }
  for (const d of db.deudas.filter((x) => enAmbito(x, ambito)))
    for (let k = 0; k < d.cuotas_totales; k++) {
      const v = fechaCuota(d, k);
      if (v > hasta) break;
      const pagado = k < d.cuotas_pagadas;
      if (v < desde && pagado) continue;
      out.push({ clase: "deuda", ref: d, k, id: d.id + k, nombre: d.entidad, detalle: `Cuota ${k + 1} de ${d.cuotas_totales}`, monto: Number(d.valor_cuota), fecha: v, categoria: "Deudas", ambito: d.ambito, estado: pagado ? "Pagado" : v < hoy ? "Vencido" : "Pendiente" });
    }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
export function fechaCuota(d, k) {
  const ini = d.fecha_inicio || iso(new Date());
  const base = Number(ini.slice(8, 10)) > d.dia_pago ? 1 : 0;
  return diaEnMes(addMes(mes(ini), base + k), d.dia_pago);
}
export const saldoDeuda = (d) => Math.max(0, d.cuotas_totales - d.cuotas_pagadas) * Number(d.valor_cuota);

/** Cuentas por cobrar con abonos calculados desde los movimientos. */
export function cobros(db, ambito, hoy) {
  const ab = {};
  for (const m of db.movimientos) if (m.cobro_id && m.tipo === "ingreso") ab[m.cobro_id] = (ab[m.cobro_id] || 0) + Number(m.monto);
  return db.cobros.filter((c) => enAmbito(c, ambito)).map((c) => {
    const abonado = ab[c.id] || 0, saldo = Math.max(0, Number(c.valor) - abonado);
    return { ...c, abonado, saldo, estado: saldo === 0 ? "Pagado" : c.fecha_vence < hoy ? "Vencido" : "Pendiente", dias: diffDays(hoy, c.fecha_vence) };
  }).sort((a, b) => a.fecha_vence.localeCompare(b.fecha_vence));
}

/** Resultado de un mes. Las transferencias y los retiros a personal no son ingreso ni gasto. */
export function resultado(db, ambito, ym) {
  const ms = db.movimientos.filter((m) => enAmbito(m, ambito) && mes(m.fecha) === ym);
  const s = (t) => sum(ms.filter((m) => m.tipo === t), (m) => Number(m.monto));
  const ingresos = s("ingreso"), gastos = s("gasto"), deuda = s("pago_deuda");
  return { ym, ingresos, gastos, deuda, neto: ingresos - gastos - deuda, retiros: retiros(db, ym) };
}
export function retiros(db, ym) {
  const de = Object.fromEntries(db.cuentas.map((c) => [c.nombre, c.ambito || PERSONAL]));
  return sum(db.movimientos.filter((m) => m.tipo === "transferencia" && mes(m.fecha) === ym && de[m.cuenta] === EMPRESA && de[m.cuenta_destino] === PERSONAL), (m) => Number(m.monto));
}
export function porCampo(db, ambito, ym, tipo, campo) {
  const o = {};
  for (const m of db.movimientos) if (m.tipo === tipo && mes(m.fecha) === ym && enAmbito(m, ambito)) { const k = m[campo] || "Sin asignar"; o[k] = (o[k] || 0) + Number(m.monto); }
  return Object.entries(o).map(([nombre, valor]) => ({ nombre, valor })).sort((a, b) => b.valor - a.valor);
}

/** Foto financiera de hoy y proyección diaria a `dias` días. */
export function panorama(db, ambito, hoy, dias = 30) {
  const hasta = addDays(hoy, dias);
  const cuentas = db.cuentas.filter((c) => c.activa !== false && enAmbito(c, ambito)).map((c) => ({ ...c, saldo: saldoCuenta(c, db.movimientos) }));
  const saldo = sum(cuentas, (c) => c.saldo);
  const pend = pagos(db, ambito, addDays(hoy, -62), hasta, hoy).filter((p) => p.estado !== "Pagado");
  const cob = cobros(db, ambito, hoy).filter((c) => c.saldo > 0);
  const metas = sum(db.metas.filter((g) => enAmbito(g, ambito)), (g) => Number(g.actual));
  const comprometido = sum(pend, (p) => p.monto);
  let sin = saldo, con = saldo;
  const serie = [];
  for (let i = 0; i <= dias; i++) {
    const f = addDays(hoy, i);
    // Lo vencido se descuenta hoy; un cobro vencido no se da por recibido.
    const sale = sum(pend.filter((p) => (i === 0 ? p.fecha <= f : p.fecha === f)), (p) => p.monto);
    const entra = sum(cob.filter((c) => c.fecha_vence === f), (c) => c.saldo);
    sin -= sale; con += entra - sale;
    serie.push({ fecha: f, sin, con, sale, entra });
  }
  const deudas = sum(db.deudas.filter((d) => enAmbito(d, ambito)), saldoDeuda);
  return { cuentas, saldo, pendientes: pend, comprometido, metas, libre: saldo - comprometido - metas, cobros: cob, porCobrar: sum(cob, (c) => c.saldo), serie, deudas, patrimonio: saldo - deudas, quiebre: serie.find((x) => x.sin < 0) };
}

export function presupuestos(db, ambito, ym) {
  const g = Object.fromEntries(porCampo(db, ambito, ym, "gasto", "categoria").map((x) => [x.nombre, x.valor]));
  return db.presupuestos.filter((p) => enAmbito(p, ambito)).map((p) => { const gastado = ambito === "Todos" ? sum(db.movimientos.filter((m) => m.tipo === "gasto" && mes(m.fecha) === ym && m.categoria === p.categoria && enAmbito(m, p.ambito || PERSONAL)), (m) => Number(m.monto)) : g[p.categoria] || 0; return { ...p, gastado, pct: Number(p.limite) ? gastado / Number(p.limite) : 0 }; }).sort((a, b) => b.pct - a.pct);
}

export function alertas(db, ambito, hoy) {
  const p = panorama(db, ambito, hoy), out = [];
  const plata = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  if (p.quiebre) out.push({ nivel: "critico", ir: "pagos", texto: p.quiebre.fecha === hoy ? "Lo que debes pagar ya supera tu saldo" : `Sin nuevos cobros, el saldo no alcanza desde el ${corta(p.quiebre.fecha)}` });
  const ven = p.pendientes.filter((x) => x.estado === "Vencido");
  if (ven.length) out.push({ nivel: "critico", ir: "pagos", texto: `${ven.length} ${ven.length === 1 ? "pago vencido" : "pagos vencidos"} por ${plata(sum(ven, (x) => x.monto))}` });
  const cv = p.cobros.filter((x) => x.estado === "Vencido");
  if (cv.length) out.push({ nivel: "aviso", ir: "cobros", texto: `${cv.length} ${cv.length === 1 ? "cobro vencido" : "cobros vencidos"} por ${plata(sum(cv, (x) => x.saldo))}` });
  for (const b of presupuestos(db, ambito, mes(hoy)).filter((x) => x.pct >= 0.9)) out.push({ nivel: b.pct > 1 ? "critico" : "aviso", ir: "planes", texto: `${b.categoria}: ${Math.round(b.pct * 100)} % del presupuesto` });
  const de = Object.fromEntries(db.cuentas.map((c) => [c.nombre, c.ambito || PERSONAL]));
  const cruz = db.movimientos.filter((m) => m.tipo !== "transferencia" && mes(m.fecha) === mes(hoy) && de[m.cuenta] && de[m.cuenta] !== (m.ambito || PERSONAL) && enAmbito(m, ambito));
  if (cruz.length) out.push({ nivel: "aviso", ir: "movimientos", texto: `${cruz.length} ${cruz.length === 1 ? "movimiento mezcla" : "movimientos mezclan"} cuentas de empresa y personal` });
  return out;
}
const M3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const corta = (s) => `${Number(s.slice(8, 10))} ${M3[Number(s.slice(5, 7)) - 1]}`;

// ---------- Registro rápido en español ----------
export const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const PISTAS = {
  "Alimentación": "almuerzo desayuno cena comida mercado restaurante domicilio cafe rappi supermercado d1 ara exito", "Vivienda": "arriendo administracion apartamento casa",
  "Transporte": "gasolina taxi uber didi indrive bus peaje parqueadero moto pasaje tiquete", "Servicios": "luz agua gas internet celular recarga plan",
  "Suscripciones": "netflix spotify suscripcion", "Educación": "universidad unir matricula curso libro", "Salud": "medico medicina drogueria eps gimnasio gym",
  "Entretenimiento": "cine fiesta salida juego", "Compras": "ropa zapatos regalo", "Nómina y equipo": "nomina sueldo editor colaborador", "Publicidad": "pauta anuncios facebook meta ads",
  "Software": "claude vercel supabase dominio hosting canva chatgpt capcut", "Impuestos": "impuesto dian iva retencion",
};
const PISTAS_IN = { "Desarrollo web": "web pagina catalogo aplicativo sistema menu tienda", "Asesorías": "asesoria consultoria capacitacion", "Pauta y campañas": "pauta campana anuncios", "Contenido y videos": "video videos grabacion contenido edicion", "Comisiones": "comision", "Salario": "sueldo salario", "Ventas": "venta vendi" };
const palabra = (t, w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(t);

export function leerMonto(t) {
  let mejor = null;
  const re = /\$?\s*(\d[\d.,]*)\s*(millones|millon|mil|mm|m|k|palos|palo|lucas)?(?![a-z0-9])/g;
  for (const r of t.matchAll(re)) {
    let n = r[1].replace(/[.,]+$/, "");
    n = /^\d{1,3}([.,]\d{3})+$/.test(n) ? n.replace(/[.,]/g, "") : n.replace(",", ".");
    let v = parseFloat(n); if (!isFinite(v)) continue;
    const u = r[2];
    if (u) v *= /^mill|^mm$|^m$|^palo/.test(u) ? 1e6 : 1e3;
    if (!u && v < 1000) continue; // "almuerzo 25" es ambiguo: se pregunta, no se adivina
    if (!mejor || v > mejor.v) mejor = { v: Math.round(v), txt: r[0] };
  }
  return mejor;
}
export function interpretar(texto, cuentas, ambito, hoy) {
  const t = norm(texto), mto = leerMonto(t);
  const halladas = cuentas.filter((c) => c.activa !== false && palabra(t, norm(c.nombre))).map((c) => ({ c, i: t.indexOf(norm(c.nombre)) })).sort((a, b) => a.i - b.i).map((x) => x.c);
  let tipo = "gasto";
  if (/(transferi|pase|mover|movi|retire|consigne)/.test(t) && halladas.length >= 2) tipo = "transferencia";
  else if (/pagó|abonó|consignó|ingresó|entró/.test(texto.toLowerCase()) || /(me pag|nos pag|me abon|me consign|recibi|cobre|vendi|ingreso|abono de)/.test(t)) tipo = "ingreso";
  let a = ambito;
  if (/\b(empresa|publifuturo|agencia)\b/.test(t)) a = EMPRESA; else if (/\bpersonal\b/.test(t)) a = PERSONAL;
  else if (a === "Todos") a = halladas[0]?.ambito || PERSONAL;
  let fecha = hoy;
  if (/\b(antier|anteayer|antes de ayer)\b/.test(t)) fecha = addDays(hoy, -2); else if (/\bayer\b/.test(t)) fecha = addDays(hoy, -1);
  const pistas = tipo === "ingreso" ? PISTAS_IN : PISTAS;
  const cat = Object.entries(pistas).find(([, w]) => w.split(" ").some((x) => palabra(t, x)))?.[0];
  const primera = cuentas.find((c) => c.activa !== false && enAmbito(c, a));
  return { tipo, monto: mto ? mto.v : "", fecha, categoria: tipo === "transferencia" ? "Transferencia" : cat || (tipo === "ingreso" ? "Otros ingresos" : "Otros"), cuenta: (halladas[0] || primera)?.nombre || "", cuenta_destino: tipo === "transferencia" ? halladas[1].nombre : "", ambito: a, descripcion: texto.trim() };
}
