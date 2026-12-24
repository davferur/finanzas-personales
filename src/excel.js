import escribir from "write-excel-file";
import * as E from "./engine.js";
export async function exportarExcel(db, ambito, ym, hoy) {
  const T = (l) => l.map((value) => ({ value, type: String, fontWeight: "bold", color: "#FFFFFF", backgroundColor: "#00012E" }));
  const c = (value, f) => value == null || value === "" ? null : typeof value === "number" ? { value, type: Number, format: f || '"$"#,##0' } : { value: String(value), type: String };
  const n = (a) => (a === E.EMPRESA ? "Empresa" : "Personal"), p = E.panorama(db, ambito, hoy);
  const hojas = {
    Resultado: [["Mes", "Ingresos", "Gastos", "Cuotas de deuda", "Resultado", "Retiros a personal"], ...[...Array(12)].map((_, k) => { const r = E.resultado(db, ambito, E.addMes(ym, k - 11)); return [r.ym, r.ingresos, r.gastos, r.deuda, r.neto, r.retiros]; })],
    Movimientos: [["Fecha", "Tipo", "Valor", "Categoría", "Cuenta", "Cuenta destino", "Cliente", "Detalle", "De"], ...db.movimientos.filter((m) => E.enAmbito(m, ambito)).sort((a, b) => b.fecha.localeCompare(a.fecha)).map((m) => [m.fecha, m.tipo, Number(m.monto), m.categoria, m.cuenta, m.cuenta_destino, m.cliente, m.descripcion, n(m.ambito)])],
    Cuentas: [["Cuenta", "Tipo", "De", "Saldo"], ...p.cuentas.map((x) => [x.nombre, x.tipo, n(x.ambito), x.saldo])],
    "Por cobrar": [["Cliente", "Concepto", "Valor", "Abonado", "Saldo", "Vence", "Estado"], ...E.cobros(db, ambito, hoy).map((x) => [x.cliente, x.concepto, Number(x.valor), x.abonado, x.saldo, x.fecha_vence, x.estado])],
    Deudas: [["Entidad", "Cuota", "Saldo", "De"], ...db.deudas.filter((d) => E.enAmbito(d, ambito)).map((d) => [d.entidad, Number(d.valor_cuota), E.saldoDeuda(d), n(d.ambito)])],
  };
  const k = Object.keys(hojas);
  await escribir(k.map((h) => hojas[h].map((f, i) => (i ? f.map((x) => c(x)) : T(f)))), { sheets: k, columns: k.map((h) => hojas[h][0].map((t) => ({ width: /Detalle|Concepto|Cliente/.test(t) ? 30 : 18 }))), stickyRowsCount: 1, fileName: `Finanzas ${ambito === "Todos" ? "todo" : n(ambito).toLowerCase()} ${ym}.xlsx` });
}
