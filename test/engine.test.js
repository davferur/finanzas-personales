import test from "node:test"; import assert from "node:assert/strict";
import * as E from "../src/engine.js";
const base = () => ({ movimientos: [], gastos_fijos: [], deudas: [], metas: [], presupuestos: [], cobros: [], cuentas: [{ nombre: "Nequi", saldo_inicial: 1000000, ambito: "Personal" }, { nombre: "Bancolombia", saldo_inicial: 5000000, ambito: "PubliFuturo" }] });
const H = "2026-12-23";
test("vencimientos: mensual, quincenal, semanal, anual, fin de mes", () => {
  const f = (o) => ({ dia_pago: 5, fecha_inicio: "2026-01-01", ...o });
  assert.deepEqual(E.vencimientos(f({}), "2026-12-01", "2027-01-31"), ["2026-12-05", "2027-01-05"]);
  assert.deepEqual(E.vencimientos(f({ frecuencia: "Quincenal" }), "2026-12-01", "2026-12-31"), ["2026-12-05", "2026-12-20"]);
  assert.deepEqual(E.vencimientos(f({ frecuencia: "Quincenal", dia_pago: 30 }), "2027-02-01", "2027-02-28"), ["2027-02-15", "2027-02-28"]);
  assert.deepEqual(E.vencimientos(f({ frecuencia: "Semanal", fecha_inicio: "2026-12-20" }), "2026-12-01", "2027-01-05"), ["2026-12-20", "2026-12-27", "2027-01-03"]);
  assert.deepEqual(E.vencimientos(f({ frecuencia: "Anual", mes_pago: 3 }), "2026-12-01", "2027-12-31"), ["2027-03-05"]);
  assert.deepEqual(E.vencimientos(f({ dia_pago: 31 }), "2027-02-01", "2027-02-28"), ["2027-02-28"]);
  assert.deepEqual(E.vencimientos(f({ frecuencia: "Único", fecha_inicio: "2026-12-10" }), "2026-12-01", "2027-02-01"), ["2027-01-05"]);
});
test("pagar un fijo baja el saldo y lo marca pagado", () => {
  const d = base(); d.gastos_fijos.push({ id: "f", nombre: "Arriendo", monto: 400000, dia_pago: 20, frecuencia: "Mensual", fecha_inicio: "2026-12-01", ambito: "Personal" });
  assert.equal(E.panorama(d, "Personal", H).pendientes[0].estado, "Vencido");
  d.movimientos.push({ tipo: "gasto", monto: 400000, cuenta: "Nequi", fecha: H, fijo_id: "f", periodo: "2026-12-20", ambito: "Personal" });
  const p = E.panorama(d, "Personal", H);
  assert.equal(p.saldo, 600000); assert.ok(!p.pendientes.some((x) => x.fecha === "2026-12-20"));
});
test("retiro empresa a personal: mueve saldos, no crea ingreso ni gasto", () => {
  const d = base(); d.movimientos.push({ tipo: "transferencia", monto: 800000, cuenta: "Bancolombia", cuenta_destino: "Nequi", fecha: H, ambito: "PubliFuturo" });
  assert.equal(E.panorama(d, "Personal", H).saldo, 1800000); assert.equal(E.panorama(d, "PubliFuturo", H).saldo, 4200000); assert.equal(E.panorama(d, "Todos", H).saldo, 6000000);
  const r = E.resultado(d, "Todos", "2026-12"); assert.equal(r.neto, 0); assert.equal(r.retiros, 800000);
});
test("cobros con abono parcial y vencidos fuera de la proyección", () => {
  const d = base(); d.cobros.push({ id: "c", cliente: "A", valor: 2000000, fecha_vence: "2026-12-30", ambito: "PubliFuturo" }, { id: "v", cliente: "B", valor: 500000, fecha_vence: "2026-12-10", ambito: "PubliFuturo" });
  d.movimientos.push({ tipo: "ingreso", monto: 200000, cuenta: "Bancolombia", fecha: H, cobro_id: "c", ambito: "PubliFuturo" });
  const p = E.panorama(d, "PubliFuturo", H);
  assert.equal(p.porCobrar, 2300000); assert.equal(p.serie.at(-1).con, 5200000 + 1800000); assert.equal(p.serie.at(-1).sin, 5200000);
});
test("cuotas de deuda", () => {
  const d = base(); const x = { id: "d", entidad: "Banco", valor_cuota: 100000, dia_pago: 10, cuotas_totales: 12, cuotas_pagadas: 1, fecha_inicio: "2026-10-15", ambito: "Personal" }; d.deudas.push(x);
  assert.equal(E.fechaCuota(x, 0), "2026-11-10"); assert.equal(E.saldoDeuda(x), 1100000);
  assert.deepEqual(E.panorama(d, "Personal", H).pendientes.map((p) => [p.fecha, p.estado]), [["2026-12-10", "Vencido"], ["2027-01-10", "Pendiente"]]);
});
test("registro rápido", () => {
  const c = base().cuentas, q = (s, a = "Todos") => E.interpretar(s, c, a, H);
  assert.deepEqual([q("almuerzo 25 mil nequi ayer").monto, q("almuerzo 25 mil nequi ayer").categoria, q("almuerzo 25 mil nequi ayer").fecha], [25000, "Alimentación", "2026-12-22"]);
  let r = q("me pagó cliente A la página web 300.000 bancolombia"); assert.deepEqual([r.tipo, r.monto, r.categoria, r.ambito], ["ingreso", 300000, "Desarrollo web", "PubliFuturo"]);
  r = q("pasé 1,5 millones de bancolombia a nequi"); assert.deepEqual([r.tipo, r.monto, r.cuenta, r.cuenta_destino], ["transferencia", 1500000, "Bancolombia", "Nequi"]);
  assert.equal(q("pagué arriendo 400k").tipo, "gasto"); assert.equal(q("pagué arriendo 400k").monto, 400000);
  assert.equal(q("almuerzo 25").monto, ""); assert.equal(q("gasolina 2 galones 32000").monto, 32000);
});
test("la fecha es local", () => assert.equal(E.iso(new Date(2026, 11, 23, 23, 30)), H));
