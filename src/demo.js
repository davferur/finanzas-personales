// Datos inventados para la vista previa. Las fechas se calculan respecto a hoy.
import { iso, addDays, addMes, mes, EMPRESA as E, PERSONAL as P } from "./engine.js";
export function demo() {
  const h = iso(new Date()), id = () => crypto.randomUUID(), M = mes(h);
  const movimientos = [];
  const mv = (tipo, monto, fecha, categoria, cuenta, ambito, descripcion, x = {}) => fecha <= h && movimientos.push({ id: id(), tipo, monto, fecha, categoria, cuenta, ambito, descripcion, ...x });
  const web = id(), arr = id(), nom = id(), soft = id(), cA = id();
  for (let k = 5; k >= 0; k--) {
    const m = addMes(M, -k), f = [0.8, 0.95, 0.7, 1.1, 1.25, 1.15][5 - k];
    mv("ingreso", Math.round(2400 * f) * 1000, m + "-04", "Desarrollo web", "Bancolombia", E, "Abono sistema digital", { cliente: "Taller Norte" });
    mv("ingreso", Math.round(1300 * f) * 1000, m + "-11", "Pauta y campañas", "Bancolombia", E, "Mensualidad pauta", { cliente: "Óptica Central" });
    mv("ingreso", Math.round(900 * f) * 1000, m + "-18", "Asesorías", "Nequi", E, "Asesoría presencial", { cliente: "Café La Loma" });
    mv("gasto", 1200000, m + "-05", "Nómina y equipo", "Bancolombia", E, "Edición de video", { fijo_id: nom, periodo: m + "-05" });
    mv("gasto", 310000, m + "-08", "Software", "Bancolombia", E, "Herramientas digitales", { fijo_id: soft, periodo: m + "-08" });
    mv("gasto", Math.round(420 * f) * 1000, m + "-14", "Publicidad", "Bancolombia", E, "Pauta propia");
    mv("transferencia", 1500000, m + "-06", "Transferencia", "Bancolombia", E, "Retiro para gastos personales", { cuenta_destino: "NU" });
    mv("gasto", 450000, m + "-07", "Vivienda", "NU", P, "Aporte casa", { fijo_id: arr, periodo: m + "-07" });
    mv("gasto", Math.round(260 * f) * 1000, m + "-10", "Alimentación", "NU", P, "Mercado");
    mv("gasto", 95000, m + "-12", "Salud", "NU", P, "Gimnasio");
    mv("gasto", Math.round(130 * f) * 1000, m + "-16", "Transporte", "Efectivo", P, "Gasolina");
    mv("gasto", Math.round(180 * f) * 1000, m + "-20", "Entretenimiento", "NU", P, "Salidas");
  }
  mv("gasto", 28000, h, "Alimentación", "Efectivo", P, "Almuerzo");
  const v = (n) => addDays(h, n);
  const fijo = (i, nombre, monto, dia, categoria, ambito) => ({ id: i, nombre, monto, dia_pago: dia, categoria, frecuencia: "Mensual", fecha_inicio: addMes(M, -5) + "-01", ambito });
  return {
    movimientos,
    cuentas: [["Bancolombia", "Banco", 1900000, E], ["Nequi", "Billetera digital", 0, E], ["NU", "Banco", 700000, P], ["Efectivo", "Efectivo", 900000, P]].map(([nombre, tipo, saldo_inicial, ambito], orden) => ({ id: id(), nombre, tipo, saldo_inicial, ambito, orden, activa: true })),
    gastos_fijos: [fijo(nom, "Edición de video", 1200000, 5, "Nómina y equipo", E), fijo(soft, "Herramientas digitales", 310000, 8, "Software", E), fijo(arr, "Aporte casa", 450000, 7, "Vivienda", P), { ...fijo(id(), "Plan de celular", 65000, 1, "Servicios", P), fecha_inicio: v(4), dia_pago: Number(v(4).slice(8)) }],
    deudas: [{ id: id(), entidad: "Crédito computador", tipo: "Préstamo", valor_total: 4800000, valor_cuota: 400000, dia_pago: Number(v(9).slice(8)), cuotas_totales: 12, cuotas_pagadas: 4, fecha_inicio: addMes(mes(v(9)), -4) + "-01", ambito: P }],
    metas: [{ id: id(), nombre: "Fondo de emergencia", objetivo: 6000000, actual: 1800000, fecha_limite: addDays(h, 200), ambito: P }],
    presupuestos: [["Publicidad", 500000, E], ["Alimentación", 320000, P], ["Entretenimiento", 250000, P]].map(([categoria, limite, ambito]) => ({ id: id(), categoria, limite, ambito })),
    cobros: [[cA, "Taller Norte", "Saldo sistema digital", 1800000, v(6), false], [id(), "Óptica Central", "Mensualidad pauta", 1300000, v(12), true], [id(), "Café La Loma", "Asesoría de noviembre", 300000, v(-8), false], [web, "Repostería Azul", "Catálogo web", 950000, v(21), false]].map(([i, cliente, concepto, valor, fecha_vence, recurrente]) => ({ id: i, cliente, concepto, valor, fecha_vence, recurrente, telefono: "", ambito: E })),
  };
}
