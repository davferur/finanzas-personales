import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import * as E from "./engine.js";
import { store, sb, uid, pin, ls, config, validar, DEMO } from "./store.js";
import { exportarExcel } from "./excel.js";

const { EMPRESA, PERSONAL } = E;
const plata = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("es-CO");
const compacta = (n) => { const a = Math.abs(n), s = n < 0 ? "−" : ""; return a >= 1e6 ? `${s}$${(a / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M` : `${s}$${Math.round(a / 1e3).toLocaleString("es-CO")} mil`; };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesLargo = (ym) => `${MESES[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
const nomAmb = (a) => (a === EMPRESA ? "Empresa" : a === "Todos" ? "Todo" : "Personal");
const relativo = (f, h) => { const d = E.diffDays(h, f); return d === 0 ? "hoy" : d === 1 ? "mañana" : d === -1 ? "ayer" : d > 0 ? `en ${d} días` : `hace ${-d} días`; };
const usarHoy = () => { const [h, s] = useState(E.iso(new Date())); useEffect(() => { const f = () => s(E.iso(new Date())); const t = setInterval(f, 60000); document.addEventListener("visibilitychange", f); return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); }; }, []); return h; };

const D = { x: "M6 6l12 12M18 6L6 18", check: "M5 12l5 5L20 7" };
const Icono = ({ n }) => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true"><path d={D[n]} /></svg>;
const VISTAS = [["inicio", "Inicio", "📊"], ["movimientos", "Movimientos", "💱"], ["cobros", "Cobros", "🔔"], ["pagos", "Pagos", "🗓️"], ["cuentas", "Cuentas", "🏦"], ["planes", "Planes", "🎯"], ["informes", "Informes", "📑"], ["ajustes", "Ajustes", "⚙️"]];
const Em = ({ e }) => <span className="em" aria-hidden="true">{e}</span>;
const EMO = { "Alimentación": "🍔", "Vivienda": "🏠", "Transporte": "🚗", "Servicios": "💡", "Suscripciones": "🔁", "Educación": "🎓", "Salud": "💊", "Entretenimiento": "🎬", "Compras": "🛍️", "Nómina y equipo": "👥", "Publicidad": "📣", "Software": "💻", "Impuestos": "🏛️", "Negocios": "💼", "Otros": "✨", "Desarrollo web": "🌐", "Asesorías": "🧠", "Pauta y campañas": "🚀", "Contenido y videos": "🎥", "Ventas": "🛒", "Comisiones": "🤝", "Salario": "💰", "Otros ingresos": "💵", "Transferencia": "🔄", "Deudas": "💳" };
const fechaLarga = (h) => E.toDate(h).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const Kpi = ({ e, t, v, n, c = "" }) => <div className={"kpi " + c}><span className="lab"><Em e={e} />{t}</span><strong>{v}</strong>{n && <small>{n}</small>}</div>;

const oscuro = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; };
const cambiarTema = () => { const t = oscuro() ? "light" : "dark"; document.documentElement.dataset.theme = t; if (!DEMO) ls.set("fin2:tema", t); };
if (!DEMO && ls.get("fin2:tema")) document.documentElement.dataset.theme = ls.get("fin2:tema");
const Ctx = React.createContext(); const usar = () => React.useContext(Ctx);

function Raiz() {
  useSyncExternalStore(store.sub, store.snap);
  const [ses, setSes] = useState(sb ? undefined : null), [abierto, setAbierto] = useState(!pin.hay());
  useEffect(() => {
    if (!sb) { store.abrir(null); return; }
    let u; const ir = (s) => { setSes(s); if (s && s.user.id !== u) { u = s.user.id; store.abrir(u); } };
    sb.auth.getSession().then(({ data }) => ir(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setTimeout(() => ir(s), 0));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { let t; const f = () => { if (document.hidden) t = Date.now(); else if (t && Date.now() - t > 120000 && pin.hay()) setAbierto(false); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);
  if (ses === undefined) return <div className="centro">Abriendo tus finanzas…</div>;
  if (sb && !ses) return <Entrar />;
  if (!abierto) return <Bloqueo abrir={() => setAbierto(true)} />;
  return <App ses={ses} />;
}
function Entrar() {
  const [nuevo, setNuevo] = useState(false), [m, setM] = useState(""), [ocup, setO] = useState(false);
  const enviar = async (e) => {
    e.preventDefault(); const f = new FormData(e.target), cred = { email: f.get("correo"), password: f.get("clave") }; setO(true); setM("");
    const { data, error } = nuevo ? await sb.auth.signUp(cred) : await sb.auth.signInWithPassword(cred);
    setO(false); if (error) setM(/Invalid login/.test(error.message) ? "Correo o contraseña incorrectos." : /fetch/i.test(error.message) ? "Supabase no responde. Revisa que el proyecto no esté pausado." : error.message); else if (nuevo && !data.session) setM("Cuenta creada. Confirma el correo que te llegó y luego entra.");
  };
  return <main className="centro fondo"><form className="puerta" onSubmit={enviar}><img src={window.LOGO} alt="PubliFuturo" /><h1>Finanzas</h1><p className="sub">Empresa y personal, separadas y al día.</p>
    <label>Correo<input name="correo" type="email" required autoComplete="email" /></label><label>Contraseña<input name="clave" type="password" minLength="8" required autoComplete={nuevo ? "new-password" : "current-password"} /></label>
    {m && <p role="alert" className="nota">{m}</p>}<button className="pri" disabled={ocup}>{ocup ? "Un momento…" : nuevo ? "Crear cuenta" : "Entrar"}</button><button type="button" className="txt" onClick={() => setNuevo(!nuevo)}>{nuevo ? "Ya tengo cuenta" : "Crear mi cuenta"}</button></form></main>;
}
function Bloqueo({ abrir }) {
  const [e, setE] = useState("");
  return <main className="centro fondo"><form className="puerta" onSubmit={(ev) => ev.preventDefault()}><img src={window.LOGO} alt="PubliFuturo" /><h1>Finanzas</h1><label>Tu PIN<input autoFocus type="password" inputMode="numeric" maxLength="6" className="pin" onChange={async (ev) => { const v = ev.target.value; setE(""); if (v.length === 6) (await pin.ok(v)) ? abrir() : (setE("PIN incorrecto"), (ev.target.value = "")); }} /></label><p role="alert" className="nota">{e}</p></form></main>;
}

function App({ ses }) {
  const db = store.db, hoy = usarHoy();
  const leerVista = () => { const h = location.hash.slice(1).replace("ver-", ""); return VISTAS.some((v) => v[0] === h) ? h : "inicio"; };
  const [vista, setV] = useState(leerVista), [ambito, setA] = useState(ls.get("fin2:ambito") || "Todos"), [modal, setModal] = useState(null), [aviso, setAviso] = useState(null), [mas, setMas] = useState(false);
  useEffect(() => { const f = () => setV(leerVista()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const ir = (v) => { location.hash = "ver-" + v; setV(v); setMas(false); scrollTo(0, 0); };
  const elegir = (a) => { setA(a); if (!DEMO) ls.set("fin2:ambito", a); };
  const t = useRef(); const decir = (texto, deshacer) => { clearTimeout(t.current); setAviso({ texto, deshacer }); t.current = setTimeout(() => setAviso(null), 6000); };
  const pan = useMemo(() => E.panorama(db, ambito, hoy), [db, ambito, hoy]);
  const acc = {
    guardar(t, row, txt = "Guardado") { store.escribir([{ t, row: { id: uid(), ...row } }]); decir(txt); },
    borrar(t, row) {
      const ops = [{ t, id: row.id }], rev = [{ t, row }];
      if (t === "movimientos" && row.deuda_id) { const d = db.deudas.find((x) => x.id === row.deuda_id); if (d) { ops.push({ t: "deudas", row: { ...d, cuotas_pagadas: Math.max(0, d.cuotas_pagadas - 1) } }); rev.push({ t: "deudas", row: d }); } }
      store.escribir(ops); decir("Eliminado", () => store.escribir(rev));
    },
    pagar(p, cuenta, fecha, monto) {
      const m = { id: uid(), monto, fecha, cuenta, ambito: p.ambito || PERSONAL, descripcion: p.clase === "deuda" ? `${p.detalle}, ${p.nombre}` : p.nombre, categoria: p.categoria };
      const ops = p.clase === "deuda" ? [{ t: "movimientos", row: { ...m, tipo: "pago_deuda", deuda_id: p.ref.id } }, { t: "deudas", row: { ...p.ref, cuotas_pagadas: p.ref.cuotas_pagadas + 1 } }] : [{ t: "movimientos", row: { ...m, tipo: "gasto", fijo_id: p.ref.id, periodo: p.fecha } }];
      const rev = [{ t: "movimientos", id: m.id }, ...(p.clase === "deuda" ? [{ t: "deudas", row: p.ref }] : [])];
      store.escribir(ops); decir(`Pagado: ${p.nombre}`, () => store.escribir(rev));
    },
    cobrar(c, cuenta, fecha, monto, categoria) {
      const { abonado, saldo, estado, dias, ...fila } = c, m = { id: uid(), tipo: "ingreso", monto, fecha, cuenta, categoria, ambito: c.ambito, cliente: c.cliente, descripcion: c.concepto || c.cliente, cobro_id: c.id };
      const ops = [{ t: "movimientos", row: m }], rev = [{ t: "movimientos", id: m.id }];
      if (monto >= saldo && c.recurrente) { const v = E.addMes(E.mes(c.fecha_vence), 1), dia = c.fecha_vence.slice(8), max = E.addDays(E.addMes(v, 1) + "-01", -1), sig = `${v}-${dia}` > max ? max : `${v}-${dia}`; if (!db.cobros.some((x) => x.cliente === c.cliente && x.concepto === c.concepto && x.fecha_vence === sig)) { const id = uid(); ops.push({ t: "cobros", row: { ...fila, id, fecha_vence: sig, created_at: undefined } }); rev.push({ t: "cobros", id }); } }
      store.escribir(ops); decir(`Recibido de ${c.cliente}`, () => store.escribir(rev));
    },
  };
  const ctx = { db, hoy, ambito, pan, ir, setModal, acc, decir, ses };
  const Vista = { inicio: Inicio, movimientos: Movs, cobros: Cobros, pagos: Pagos, cuentas: Cuentas, planes: Planes, informes: Informes, ajustes: Ajustes }[vista];
  const nuevo = () => setModal(<FormMov />), sinCuentas = !db.cuentas.length && store.estado !== "sincronizando";
  const aler = E.alertas(db, ambito, hoy), venc = pan.pendientes.filter((p) => p.estado === "Vencido").length, cven = pan.cobros.filter((c) => c.estado === "Vencido").length, act = VISTAS.find((v) => v[0] === vista);
  const cuenta = { cobros: [pan.cobros.length, cven], pagos: [pan.pendientes.length, venc] };
  const Pil = ({ k }) => cuenta[k]?.[0] ? <span className={"pill " + (cuenta[k][1] ? "alerta" : "")}>{cuenta[k][1] || cuenta[k][0]}</span> : null;
  const correo = ses?.user.email, marca = <div className="brand"><img src={window.LOGO} alt="PubliFuturo" /><div><b>Finanzas</b><small>PubliFuturo y personal</small></div></div>;
  return <Ctx.Provider value={{ ...ctx, aler }}><div className="app">
    <aside className="lado">{marca}<nav>{VISTAS.map(([k, n, e]) => <button key={k} aria-current={vista === k ? "page" : undefined} onClick={() => ir(k)}><Em e={e} />{n}<Pil k={k} /></button>)}</nav>
      <div className="yo"><span className="avatar">DU</span><div><b>David Uribe</b><small>{DEMO ? "Vista previa" : correo ? "☁️ En la nube" : "📱 Solo en este equipo"}</small></div><button className="redondo" aria-label="Cambiar entre claro y oscuro" onClick={cambiarTema}>🌙</button></div></aside>
    <div className="cuerpo">
      <header className="tope"><div className="tit"><h1><Em e={act[2]} />{act[1]}</h1><small>{fechaLarga(hoy)}</small></div><div className="seg" role="group" aria-label="Ver finanzas de">{[["Todos", "🌎"], [EMPRESA, "🏢"], [PERSONAL, "👤"]].map(([a, e]) => <button key={a} aria-pressed={ambito === a} onClick={() => elegir(a)}><Em e={e} />{nomAmb(a)}</button>)}</div><button className="redondo luna" aria-label="Cambiar entre claro y oscuro" onClick={cambiarTema}>🌙</button><button className="redondo camp" aria-label={`Avisos: ${aler.length}`} onClick={() => ir("inicio")}>🔔{aler.length > 0 && <i>{aler.length}</i>}</button><button className="pri nuevo" onClick={nuevo}>＋ Registrar</button></header>
      {DEMO && <p className="cinta"><b>🧪 DEMO</b> Datos inventados. Lo que cambies aquí no se guarda.</p>}
      {store.error && <p className="caja r" role="status"><Em e="📡" /><span>{store.error} {store.cola.length > 0 && `Pendientes por subir: ${store.cola.length}.`}</span><button className="btn" onClick={() => store.sync()}>Reintentar</button></p>}
      {ses && store.datosLocales() && <p className="caja b"><Em e="☁️" /><span>Hay datos guardados solo en este dispositivo.</span><button className="btn" onClick={() => { store.subirLocales(); decir("Subiendo tus datos"); }}>Subirlos</button></p>}
      {sinCuentas && vista !== "ajustes" ? <Empezar /> : <Vista key={vista} />}
    </div>
    <nav className="abajo">{VISTAS.slice(0, 4).map(([k, n, e]) => <button key={k} aria-current={vista === k ? "page" : undefined} onClick={() => ir(k)}><Em e={e} />{n}<Pil k={k} /></button>)}<button aria-expanded={mas} aria-current={VISTAS.slice(4).some((v) => v[0] === vista) ? "page" : undefined} onClick={() => setMas(!mas)}><Em e="☰" />Más</button></nav>
    {mas && <><div className="velo claro" onClick={() => setMas(false)} /><div className="menumas">{VISTAS.slice(4).map(([k, n, e]) => <button key={k} onClick={() => ir(k)}><Em e={e} />{n}</button>)}</div></>}
    {modal && <Modal cerrar={() => setModal(null)}>{modal}</Modal>}
    {aviso && <div className="toast" role="status">{aviso.texto}{aviso.deshacer && <button onClick={() => { aviso.deshacer(); setAviso(null); }}>Deshacer</button>}</div>}
  </div></Ctx.Provider>;
}
function Modal({ children, cerrar }) {
  const r = useRef();
  useEffect(() => { const antes = document.activeElement; r.current.querySelector("input,select,button")?.focus(); const k = (e) => { if (e.key === "Escape") cerrar(); if (e.key === "Tab") { const l = [...r.current.querySelectorAll("input,select,button")].filter((x) => x.offsetParent), a = l[0], z = l.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } }; addEventListener("keydown", k); return () => { removeEventListener("keydown", k); antes?.focus?.(); }; }, []);
  return <div className="velo" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}><section className="hoja" role="dialog" aria-modal="true" ref={r}><button className="cerrar" aria-label="Cerrar" onClick={cerrar}><Icono n="x" /></button>{children}</section></div>;
}

// ---------- Campos ----------
const Monto = ({ v, set, id, ...x }) => <input id={id} inputMode="numeric" required className="num" value={v === "" || v == null ? "" : Number(v).toLocaleString("es-CO")} onChange={(e) => { const n = e.target.value.replace(/\D/g, ""); set(n ? Number(n) : ""); }} placeholder="$0" {...x} />;
const Sel = ({ v, set, op, ...x }) => <select value={v || ""} onChange={(e) => set(e.target.value)} {...x}>{!op.some((o) => (o[0] ?? o) === v || o === v) && <option value={v || ""}>{v || "Elige…"}</option>}{op.map((o) => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}</select>;
const Amb = ({ v, set }) => <div className="seg campo" role="group" aria-label="Pertenece a">{[EMPRESA, PERSONAL].map((a) => <button type="button" key={a} aria-pressed={v === a} onClick={() => set(a)}>{nomAmb(a)}</button>)}</div>;
const opCuentas = (db) => db.cuentas.filter((c) => c.activa !== false).map((c) => [c.nombre, c.nombre]);
const porDefecto = (a) => (a === "Todos" ? PERSONAL : a);
const cuentaDe = (db, a) => (db.cuentas.find((c) => c.activa !== false && (c.ambito || PERSONAL) === a) || db.cuentas[0])?.nombre || "";
function useForm(ini) { const [f, s] = useState(ini); return [f, (k) => (v) => s((p) => ({ ...p, [k]: v?.target ? v.target.value : v })), s]; }
function Form({ titulo, onOk, ok = "Guardar", borrar, children }) { const { setModal } = usar(); return <form onSubmit={(e) => { e.preventDefault(); if (onOk() !== false) setModal(null); }}><h2>{titulo}</h2>{children}<div className="pie">{borrar && <button type="button" className="txt mal" onClick={() => { borrar(); setModal(null); }}>Eliminar</button>}<button className="pri">{ok}</button></div></form>; }

function FormMov({ m, tipo }) {
  const { db, hoy, ambito, acc } = usar(), a0 = porDefecto(ambito);
  const [f, set, todo] = useForm(m || { tipo: tipo || "gasto", monto: "", fecha: hoy, categoria: tipo === "ingreso" ? E.CAT_INGRESO[0] : E.CAT_GASTO[0], cuenta: cuentaDe(db, a0), ambito: a0, descripcion: "", cliente: "" });
  const [frase, setFrase] = useState(""), [err, setErr] = useState("");
  const leer = (x) => { setFrase(x); if (x.trim()) todo((p) => ({ ...p, ...E.interpretar(x, db.cuentas, ambito, hoy) })); };
  const cambiaTipo = (t) => todo((p) => ({ ...p, tipo: t, categoria: t === "ingreso" ? E.CAT_INGRESO[0] : t === "transferencia" ? "Transferencia" : t === "pago_deuda" ? "Deudas" : E.CAT_GASTO[0], cuenta_destino: t === "transferencia" ? p.cuenta_destino || db.cuentas.find((c) => c.nombre !== p.cuenta)?.nombre : null }));
  const amb = Object.fromEntries(db.cuentas.map((c) => [c.nombre, c.ambito || PERSONAL])), tr = f.tipo === "transferencia";
  const ok = () => { if (!f.monto) { setErr("Escribe el valor."); return false; } if (!f.cuenta || (tr && (!f.cuenta_destino || f.cuenta === f.cuenta_destino))) { setErr("Elige dos cuentas distintas."); return false; } acc.guardar("movimientos", { ...f, cliente: f.cliente || null, cuenta_destino: tr ? f.cuenta_destino : null, ambito: tr ? amb[f.cuenta] : f.ambito }, m ? "Cambios guardados" : "Registrado"); };
  return <Form titulo={m ? "Editar movimiento" : "Registrar"} onOk={ok} borrar={m && (() => acc.borrar("movimientos", m))}>
    {!m && <label>Escríbelo como lo dirías<input value={frase} onChange={(e) => leer(e.target.value)} placeholder="Ej.: almuerzo 25 mil nequi" /></label>}
    <div className="seg campo" role="group" aria-label="Tipo">{[["gasto", "Gasto"], ["ingreso", "Ingreso"], ["transferencia", "Entre cuentas"]].concat(f.tipo === "pago_deuda" ? [["pago_deuda", "Deuda"]] : []).map(([k, n]) => <button type="button" key={k} aria-pressed={f.tipo === k} onClick={() => f.tipo !== k && cambiaTipo(k)}>{n}</button>)}</div>
    <label>Valor<Monto v={f.monto} set={set("monto")} className="num grande" /></label>
    <div className="dos"><label>{tr ? "Sale de" : "Cuenta"}<Sel v={f.cuenta} set={set("cuenta")} op={opCuentas(db)} /></label>{tr ? <label>Entra a<Sel v={f.cuenta_destino} set={set("cuenta_destino")} op={opCuentas(db)} /></label> : <label>Categoría<Sel v={f.categoria} set={set("categoria")} op={f.tipo === "ingreso" ? E.CAT_INGRESO : f.tipo === "gasto" ? E.CAT_GASTO : ["Deudas"]} /></label>}</div>
    {tr && amb[f.cuenta] === EMPRESA && amb[f.cuenta_destino] === PERSONAL && <p className="nota">Se registra como retiro de la empresa: no cuenta como gasto ni como ingreso.</p>}
    {!tr && <Amb v={f.ambito || PERSONAL} set={set("ambito")} />}
    {!tr && amb[f.cuenta] && amb[f.cuenta] !== (f.ambito || PERSONAL) && <p className="nota aten">Esta cuenta es de {nomAmb(amb[f.cuenta]).toLowerCase()}. Quedará marcado como mezcla.</p>}
    <div className="dos"><label>Fecha<input type="date" required value={f.fecha} onChange={set("fecha")} /></label>{!tr && f.ambito === EMPRESA && <label>Cliente o proyecto<input list="clientes" value={f.cliente || ""} onChange={set("cliente")} /><datalist id="clientes">{[...new Set([...db.cobros, ...db.movimientos].map((x) => x.cliente).filter(Boolean))].map((c) => <option key={c} value={c} />)}</datalist></label>}</div>
    <label>Detalle<input value={f.descripcion || ""} onChange={set("descripcion")} /></label><p role="alert" className="nota aten">{err}</p></Form>;
}
function FormPagar({ p }) {
  const { db, hoy, acc } = usar(); const [f, set] = useForm({ cuenta: cuentaDe(db, p.ambito || PERSONAL), fecha: hoy, monto: p.monto });
  return <Form titulo={`Pagar ${p.nombre}`} ok="Marcar pagado" onOk={() => (f.monto ? acc.pagar(p, f.cuenta, f.fecha, f.monto) : false)}><p className="sub">{p.detalle || p.categoria}, vence {E.corta(p.fecha)}</p><label>Valor pagado<Monto v={f.monto} set={set("monto")} className="num grande" /></label><div className="dos"><label>Sale de<Sel v={f.cuenta} set={set("cuenta")} op={opCuentas(db)} /></label><label>Fecha<input type="date" required value={f.fecha} onChange={set("fecha")} /></label></div></Form>;
}
function FormCobrar({ c }) {
  const { db, hoy, acc } = usar(); const [f, set] = useForm({ cuenta: cuentaDe(db, c.ambito), fecha: hoy, monto: c.saldo, categoria: E.CAT_INGRESO[0] });
  return <Form titulo={`Recibir de ${c.cliente}`} ok="Registrar ingreso" onOk={() => (f.monto ? acc.cobrar(c, f.cuenta, f.fecha, f.monto, f.categoria) : false)}><p className="sub">Saldo {plata(c.saldo)}. Si recibes menos, queda como abono.</p><label>Valor recibido<Monto v={f.monto} set={set("monto")} className="num grande" /></label><div className="dos"><label>Entra a<Sel v={f.cuenta} set={set("cuenta")} op={opCuentas(db)} /></label><label>Fecha<input type="date" required value={f.fecha} onChange={set("fecha")} /></label></div><label>Categoría<Sel v={f.categoria} set={set("categoria")} op={E.CAT_INGRESO} /></label></Form>;
}
function FormCobro({ c }) {
  const { hoy, acc, db } = usar(); const lim = c && db.cobros.find((x) => x.id === c.id);
  const [f, set] = useForm(lim || { cliente: "", concepto: "", valor: "", fecha_vence: E.addDays(hoy, 8), telefono: "", recurrente: false, ambito: EMPRESA });
  return <Form titulo={c ? "Editar cobro" : "Nuevo cobro"} onOk={() => (f.valor ? acc.guardar("cobros", f) : false)} borrar={c && (() => acc.borrar("cobros", lim))}><label>Cliente<input required value={f.cliente} onChange={set("cliente")} /></label><label>Concepto<input value={f.concepto || ""} onChange={set("concepto")} /></label><div className="dos"><label>Valor<Monto v={f.valor} set={set("valor")} /></label><label>Vence<input type="date" required value={f.fecha_vence} onChange={set("fecha_vence")} /></label></div><label>WhatsApp del cliente<input inputMode="tel" value={f.telefono || ""} onChange={set("telefono")} /></label><label className="marca-ck"><input type="checkbox" checked={!!f.recurrente} onChange={(e) => set("recurrente")(e.target.checked)} />Se repite cada mes</label></Form>;
}
function FormFijo({ x }) {
  const { hoy, ambito, acc } = usar(); const [f, set, todo] = useForm(x || { nombre: "", monto: "", categoria: "Servicios", frecuencia: "Mensual", fecha_inicio: hoy, ambito: porDefecto(ambito) });
  const [prox, setProx] = useState(x ? E.vencimientos(x, hoy, E.addDays(hoy, 370))[0] || x.fecha_inicio || hoy : hoy);
  return <Form titulo={x ? "Editar pago fijo" : "Nuevo pago fijo"} borrar={x && (() => acc.borrar("gastos_fijos", x))} onOk={() => { if (!f.monto) return false; const cambio = !x || f.frecuencia !== x.frecuencia || prox !== (E.vencimientos(x, hoy, E.addDays(hoy, 370))[0] || x.fecha_inicio || hoy); acc.guardar("gastos_fijos", { ...f, ...(cambio ? { fecha_inicio: prox, dia_pago: Number(prox.slice(8)), mes_pago: Number(prox.slice(5, 7)) } : {}) }); }}><label>Nombre<input required value={f.nombre} onChange={set("nombre")} /></label><div className="dos"><label>Valor<Monto v={f.monto} set={set("monto")} /></label><label>Próximo pago<input type="date" required value={prox} onChange={(e) => setProx(e.target.value)} /></label><label>Se repite<Sel v={f.frecuencia} set={set("frecuencia")} op={E.FRECUENCIAS} /></label><label>Categoría<Sel v={f.categoria} set={set("categoria")} op={E.CAT_GASTO} /></label></div><Amb v={f.ambito || PERSONAL} set={set("ambito")} /></Form>;
}
function FormDeuda({ x }) {
  const { hoy, ambito, acc } = usar(); const [f, set] = useForm(x || { entidad: "", tipo: "Préstamo", valor_cuota: "", dia_pago: "", cuotas_totales: "", cuotas_pagadas: 0, ambito: porDefecto(ambito), fecha_inicio: hoy }); const [prox, setProx] = useState(x ? E.fechaCuota(x, x.cuotas_pagadas) : hoy);
  return <Form titulo={x ? "Editar deuda" : "Nueva deuda"} borrar={x && (() => acc.borrar("deudas", x))} onOk={() => { const tot = Number(f.cuotas_totales), pag = Number(f.cuotas_pagadas); if (!f.valor_cuota || pag > tot) return false; acc.guardar("deudas", { ...f, cuotas_totales: tot, cuotas_pagadas: pag, valor_total: f.valor_total || f.valor_cuota * tot, dia_pago: Number(prox.slice(8)), fecha_inicio: E.addMes(E.mes(prox), -pag) + "-01" }); }}><label>A quién le debes<input required value={f.entidad} onChange={set("entidad")} /></label><div className="dos"><label>Valor de la cuota<Monto v={f.valor_cuota} set={set("valor_cuota")} /></label><label>Próxima cuota<input type="date" required value={prox} onChange={(e) => setProx(e.target.value)} /></label><label>Total de cuotas<input type="number" min="1" max="480" required value={f.cuotas_totales} onChange={set("cuotas_totales")} /></label><label>Ya pagadas<input type="number" min="0" max={f.cuotas_totales || 480} required value={f.cuotas_pagadas} onChange={set("cuotas_pagadas")} /></label></div><Amb v={f.ambito || PERSONAL} set={set("ambito")} /></Form>;
}
function FormCuenta({ x }) {
  const { db, ambito, acc, hoy, decir } = usar(); const [f, set] = useForm(x || { nombre: "", tipo: "Banco", saldo_inicial: "", ambito: porDefecto(ambito), activa: true, orden: db.cuentas.length }); const calc = x ? E.saldoCuenta(x, db.movimientos) : 0, [real, setReal] = useState(x ? calc : ""), [err, setErr] = useState("");
  const usos = x ? db.movimientos.filter((m) => m.cuenta === x.nombre || m.cuenta_destino === x.nombre) : [];
  const ok = () => {
    const nombre = f.nombre.trim(); if (db.cuentas.some((c) => c.id !== x?.id && E.norm(c.nombre) === E.norm(nombre))) { setErr("Ya tienes una cuenta con ese nombre."); return false; }
    if (!x) return acc.guardar("cuentas", { ...f, nombre, saldo_inicial: f.saldo_inicial || 0 });
    const dif = usos.length ? Number(real || 0) - calc : 0, ops = [{ t: "cuentas", row: { ...f, nombre, ...(usos.length ? {} : { saldo_inicial: Number(real || 0) }) } }]; if (nombre !== x.nombre) usos.forEach((m) => ops.push({ t: "movimientos", row: { ...m, cuenta: m.cuenta === x.nombre ? nombre : m.cuenta, cuenta_destino: m.cuenta_destino === x.nombre ? nombre : m.cuenta_destino } }));
    if (dif) ops.push({ t: "movimientos", row: { id: uid(), tipo: dif > 0 ? "ingreso" : "gasto", monto: Math.abs(dif), fecha: hoy, cuenta: nombre, categoria: dif > 0 ? "Otros ingresos" : "Otros", ambito: f.ambito, descripcion: "Ajuste para cuadrar con el saldo real" } });
    store.escribir(ops); decir(dif ? `Cuenta cuadrada con un ajuste de ${plata(dif)}` : "Guardado");
  };
  return <Form titulo={x ? x.nombre : "Nueva cuenta"} onOk={ok} borrar={x && !usos.length && (() => acc.borrar("cuentas", x))}><label>Nombre<input required value={f.nombre} onChange={set("nombre")} /></label><div className="dos"><label>Tipo<Sel v={f.tipo} set={set("tipo")} op={["Banco", "Billetera digital", "Efectivo", "Ahorro"]} /></label>{x ? <label>Saldo real hoy<Monto v={real} set={setReal} required={false} /></label> : <label>Saldo de hoy<Monto v={f.saldo_inicial} set={set("saldo_inicial")} required={false} /></label>}</div>{x && usos.length > 0 && Number(real || 0) !== calc && <p className="nota aten">Hay {plata(Number(real || 0) - calc)} de diferencia. Se creará un ajuste para cuadrar.</p>}<Amb v={f.ambito || PERSONAL} set={set("ambito")} />{x && <label className="marca-ck"><input type="checkbox" checked={f.activa !== false} onChange={(e) => set("activa")(e.target.checked)} />Cuenta activa</label>}<p role="alert" className="nota aten">{err}</p></Form>;
}
function FormMeta({ x }) { const { ambito, acc } = usar(); const [f, set] = useForm(x || { nombre: "", objetivo: "", actual: "", fecha_limite: "", ambito: porDefecto(ambito) }); return <Form titulo={x ? "Editar meta" : "Nueva meta"} borrar={x && (() => acc.borrar("metas", x))} onOk={() => (f.objetivo ? acc.guardar("metas", { ...f, actual: f.actual || 0, fecha_limite: f.fecha_limite || null }) : false)}><label>Meta<input required value={f.nombre} onChange={set("nombre")} /></label><div className="dos"><label>Objetivo<Monto v={f.objetivo} set={set("objetivo")} /></label><label>Ya apartado<Monto v={f.actual} set={set("actual")} required={false} /></label></div><label>Fecha límite<input type="date" value={f.fecha_limite || ""} onChange={set("fecha_limite")} /></label><Amb v={f.ambito || PERSONAL} set={set("ambito")} /><p className="nota">Lo apartado sigue en tus cuentas, pero se descuenta de lo que puedes gastar.</p></Form>; }
function FormPres({ x }) { const { ambito, acc, db, decir } = usar(); const lim = x && db.presupuestos.find((p) => p.id === x.id); const [f, set] = useForm(lim || { categoria: "Alimentación", limite: "", ambito: porDefecto(ambito) }); return <Form titulo={x ? "Editar presupuesto" : "Nuevo presupuesto"} borrar={x && (() => acc.borrar("presupuestos", lim))} onOk={() => { if (!f.limite) return false; const ya = db.presupuestos.find((p) => p.id !== f.id && p.categoria === f.categoria && (p.ambito || PERSONAL) === f.ambito); acc.guardar("presupuestos", ya && !x ? { ...ya, limite: f.limite } : f); }}><div className="dos"><label>Categoría<Sel v={f.categoria} set={set("categoria")} op={E.CAT_GASTO} /></label><label>Límite al mes<Monto v={f.limite} set={set("limite")} /></label></div><Amb v={f.ambito || PERSONAL} set={set("ambito")} /></Form>; }

// ---------- Gráficas ----------
function useAncho() { const r = useRef(), [w, s] = useState(0); useEffect(() => { const o = new ResizeObserver(([e]) => s(Math.round(e.contentRect.width))); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w]; }
function Proyeccion({ serie, hayCobros }) {
  const [r, w] = useAncho(), [i, setI] = useState(null), H = 230, izq = 4, der = 4, arr = 26, aba = 24;
  const vals = serie.flatMap((s) => [s.sin, s.con]), min = Math.min(0, ...vals), max = Math.max(1, ...vals), n = serie.length - 1;
  const X = (k) => izq + (k / n) * (w - izq - der), Y = (v) => arr + (1 - (v - min) / (max - min || 1)) * (H - arr - aba);
  const paso = (k) => serie.map((s, j) => (j ? `H${X(j).toFixed(1)}V${Y(s[k]).toFixed(1)}` : `M${X(0)} ${Y(s[k]).toFixed(1)}`)).join("");
  const mover = (e) => { const b = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(n, Math.round(((e.clientX - b.left - izq) / (w - izq - der)) * n)))); };
  const s = serie[i ?? n];
  return <figure className="proy" ref={r}><figcaption><span>{i == null ? "En 30 días" : E.corta(s.fecha)}</span>{hayCobros && <span><i className="linea a" />Si te pagan a tiempo <b>{plata(s.con)}</b></span>}<span><i className="linea b" />{hayCobros ? "Sin esos cobros" : "Saldo"} <b>{plata(s.sin)}</b></span></figcaption>
    {w > 0 && <svg width={w} height={H} tabIndex="0" role="img" aria-label={`Saldo proyectado a 30 días: ${plata(serie[n].con)} si te pagan a tiempo, ${plata(serie[n].sin)} sin esos cobros`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setI(null)} onBlur={() => setI(null)} onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setI(Math.max(0, Math.min(n, (i ?? n) + d))); } }}>
      <line className="cero" x1="0" x2={w} y1={Y(0)} y2={Y(0)} />{min < 0 && <text x={w - 4} y={Y(0) - 5} textAnchor="end">$0</text>}
      <defs><linearGradient id="ar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" className="g1" /><stop offset="1" className="g2" /></linearGradient></defs><path className="area" d={`${paso(hayCobros ? "con" : "sin")}V${Y(min)}H${X(0)}Z`} />{hayCobros && <path className="a" d={paso("con")} />}<path className="b" d={paso("sin")} />
      {[0, 10, 20, 30].map((k) => <text key={k} x={X(k)} y={H - 6} textAnchor={k === 0 ? "start" : k === 30 ? "end" : "middle"}>{k ? E.corta(serie[k].fecha) : "hoy"}</text>)}
      {i != null && <><line className="mira" x1={X(i)} x2={X(i)} y1={arr - 8} y2={H - aba} />{hayCobros && <circle className="a" cx={X(i)} cy={Y(s.con)} r="5" />}<circle className="b" cx={X(i)} cy={Y(s.sin)} r="5" /></>}</svg>}</figure>;
}
function Meses({ datos }) {
  const max = Math.max(1, ...datos.flatMap((d) => [d.ingresos, d.gastos + d.deuda])); const [i, setI] = useState(datos.length - 1), s = datos[i];
  return <figure className="meses"><figcaption><span>{mesLargo(s.ym)}</span><span><i className="pt a" />Entró <b>{plata(s.ingresos)}</b></span><span><i className="pt b" />Salió <b>{plata(s.gastos + s.deuda)}</b></span></figcaption><div className="barras">{datos.map((d, k) => <button key={d.ym} aria-pressed={k === i} aria-label={`${mesLargo(d.ym)}: entró ${plata(d.ingresos)}, salió ${plata(d.gastos + d.deuda)}`} onPointerEnter={() => setI(k)} onFocus={() => setI(k)} onClick={() => setI(k)}><span className="par"><i className="a" style={{ height: `${(d.ingresos / max) * 100}%` }} /><i className="b" style={{ height: `${((d.gastos + d.deuda) / max) * 100}%` }} /></span>{MESES[+d.ym.slice(5) - 1].slice(0, 3)}</button>)}</div></figure>;
}
const Barras = ({ l, vacio }) => { if (!l.length) return <p className="vacio">{vacio}</p>; const max = l[0].valor; return <ul className="hbar">{l.slice(0, 7).map((x) => <li key={x.nombre}><span>{EMO[x.nombre] && <Em e={EMO[x.nombre]} />}{x.nombre}</span><b>{plata(x.valor)}</b><i style={{ width: `${Math.max(2, (x.valor / max) * 100)}%` }} /></li>)}</ul>; };

// ---------- Vistas ----------
const Sec = ({ t, e, children, accion, c = "" }) => <section className={"card " + c}><div className="card-h"><h2>{e && <Em e={e} />}{t}</h2>{accion}</div><div className="card-b">{children}</div></section>;
function Empezar() {
  const { setModal } = usar();
  const crear = () => store.escribir([["Bancolombia", "Banco", EMPRESA], ["Banco de Bogotá", "Banco", EMPRESA], ["Nequi", "Billetera digital", PERSONAL], ["NU", "Banco", PERSONAL], ["Davibank", "Banco", PERSONAL], ["Efectivo", "Efectivo", PERSONAL]].map(([nombre, tipo, ambito], orden) => ({ t: "cuentas", row: { id: uid(), nombre, tipo, ambito, orden, saldo_inicial: 0, activa: true } })));
  return <main><section className="heroe"><h2>👋 Empieza por tus cuentas</h2><p>Di cuánto hay hoy en cada una y si es de la empresa o tuya. Con eso ya puedes registrar.</p><div className="fila"><button className="pri inv" onClick={crear}>Crear mis 6 cuentas</button><button className="pri fan" onClick={() => setModal(<FormCuenta />)}>Agregar una</button></div></section></main>;
}
function Inicio() {
  const { db, hoy, ambito, pan, ir, setModal } = usar(), al = E.alertas(db, ambito, hoy), r = E.resultado(db, ambito, E.mes(hoy)), prox = pan.pendientes.filter((p) => p.fecha <= E.addDays(hoy, 14));
  const vence = pan.pendientes.filter((p) => p.estado === "Vencido").length, atajo = (e, t, n, f) => <button className="atajo" onClick={f}><Em e={e} /><b>{t}</b><small>{n}</small></button>;
  return <main><p className="franja">DAVID URIBE · Viendo = <b>{nomAmb(ambito).toUpperCase()}</b> · {pan.cuentas.length} CUENTAS · Pagos = <b className={vence ? "mal" : ""}>{vence ? `${vence} VENCIDO${vence > 1 ? "S" : ""}` : "AL DÍA"}</b></p>
    {al.map((a) => <p key={a.texto} className={"caja " + (a.nivel === "critico" ? "r" : "y")}><Em e={a.nivel === "critico" ? "🔴" : "🟡"} /><span>{a.texto}</span><button className="btn" onClick={() => ir(a.ir)}>Ver</button></p>)}
    <div className="kpis"><Kpi c="hero" e="💸" t="Puedes gastar" v={plata(pan.libre)} n={pan.metas > 0 ? `Sin pagos a 30 días ni ${plata(pan.metas)} de metas` : "Después de los pagos a 30 días"} /><Kpi e="🏦" t="En cuentas" v={plata(pan.saldo)} n={`${pan.cuentas.length} cuentas activas`} /><Kpi e="🔔" t="Por cobrar" v={plata(pan.porCobrar)} n={`${pan.cobros.length} pendientes`} /><Kpi e="🗓️" t="Pagos a 30 días" v={plata(pan.comprometido)} n={`${pan.pendientes.length} por pagar`} /><Kpi e="📈" c={r.neto < 0 ? "baja" : "sube"} t="Resultado del mes" v={plata(r.neto)} n={`Entró ${compacta(r.ingresos)}, salió ${compacta(r.gastos + r.deuda)}`} /></div>
    <div className="col2 ancha"><Sec e="🔮" t="Tu saldo en los próximos 30 días"><Proyeccion serie={pan.serie} hayCobros={pan.serie.some((x) => x.entra)} /></Sec><Sec e="⚡" t="Accesos rápidos"><div className="atajos">{atajo("🧾", "Gasto", "Registrar salida", () => setModal(<FormMov tipo="gasto" />))}{atajo("💰", "Ingreso", "Registrar entrada", () => setModal(<FormMov tipo="ingreso" />))}{atajo("🔔", "Cobro", "A un cliente", () => setModal(<FormCobro />))}{atajo("🗓️", "Pago fijo", "Programar", () => setModal(<FormFijo />))}</div></Sec></div>
    <div className="col2"><Sec e="🗓️" t="Próximos pagos" accion={<button className="txt" onClick={() => ir("pagos")}>Ver todos</button>}>{prox.length ? <ul className="lista">{prox.slice(0, 5).map((p) => <FilaPago key={p.id} p={p} />)}</ul> : <p className="vacio">Nada por pagar en 14 días.</p>}</Sec>
      <Sec e="🔔" t="Por cobrar" accion={<button className="txt" onClick={() => ir("cobros")}>Ver todos</button>}>{pan.cobros.length ? <ul className="lista">{pan.cobros.slice(0, 5).map((c) => <FilaCobro key={c.id} c={c} />)}</ul> : <p className="vacio">No tienes cobros pendientes.</p>}</Sec>
      <Sec e="⚡" t={`Cómo va ${mesLargo(E.mes(hoy)).split(" ")[0]}`}><dl className="res"><div><dt>Entró</dt><dd>{plata(r.ingresos)}</dd></div><div><dt>Salió</dt><dd>{plata(r.gastos + r.deuda)}</dd></div><div><dt>Queda</dt><dd>{plata(r.neto)}</dd></div>{ambito !== PERSONAL && r.retiros > 0 && <div><dt>Retiros a personal</dt><dd>{plata(r.retiros)}</dd></div>}</dl></Sec>
      <Sec e="🍩" t="En qué se va la plata"><Barras l={E.porCampo(db, ambito, E.mes(hoy), "gasto", "categoria")} vacio="Aún no registras gastos este mes." /></Sec></div></main>;
}
function FilaPago({ p }) { const { hoy, setModal, ambito } = usar(); return <li className={p.estado.toLowerCase()}><span className="ico2">{EMO[p.categoria] || "🧾"}</span><button className="info" onClick={() => setModal(p.clase === "fijo" ? <FormFijo x={p.ref} /> : <FormDeuda x={p.ref} />)}><b>{p.nombre}</b><small>{p.estado === "Vencido" ? "Vencido " : ""}{relativo(p.fecha, hoy)}, {E.corta(p.fecha)}{p.detalle && `. ${p.detalle}`}{ambito === "Todos" && `. ${nomAmb(p.ambito || PERSONAL)}`}</small></button><span className="val">{plata(p.monto)}</span>{p.estado === "Pagado" ? <span className="hecho"><Icono n="check" />Pagado</span> : <button className="mini" disabled={p.clase === "deuda" && p.k !== p.ref.cuotas_pagadas} onClick={() => setModal(<FormPagar p={p} />)}>Pagar</button>}</li>; }
function FilaCobro({ c }) {
  const { hoy, setModal } = usar(), tel = (c.telefono || "").replace(/\D/g, ""), num = tel.length === 10 ? "57" + tel : tel;
  const msg = `Hola, ${c.cliente}. Te recuerdo el pago de *${plata(c.saldo)}*${c.concepto ? ` por ${c.concepto}` : ""}, con vencimiento el ${E.corta(c.fecha_vence)}. ¿Me confirmas cuándo lo realizas? Gracias.`;
  return <li className={c.estado.toLowerCase()}><span className="ico2">{c.estado === "Vencido" ? "🔴" : c.estado === "Pagado" ? "✅" : "🤝"}</span><button className="info" onClick={() => setModal(<FormCobro c={c} />)}><b>{c.cliente}</b><small>{c.estado === "Vencido" ? "Vencido " : ""}{relativo(c.fecha_vence, hoy)}{c.concepto && `. ${c.concepto}`}{c.abonado > 0 && `. Abonó ${plata(c.abonado)}`}</small></button><span className="val">{plata(c.saldo || Number(c.valor))}</span>{c.estado === "Pagado" ? <span className="hecho"><Icono n="check" />Pagado</span> : <>{num && <a className="mini sec2" href={`https://wa.me/${num}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">WhatsApp</a>}<button className="mini" onClick={() => setModal(<FormCobrar c={c} />)}>Recibir</button></>}</li>;
}
function Movs() {
  const { db, hoy, ambito, setModal } = usar(), [q, setQ] = useState(""), [tipo, setT] = useState(""), [cuenta, setC] = useState(""), [ym, setM] = useState(E.mes(hoy)), [max, setMax] = useState(120);
  const meses = [...new Set([E.mes(hoy), ...db.movimientos.map((m) => E.mes(m.fecha))])].sort().reverse(), de = Object.fromEntries(db.cuentas.map((c) => [c.nombre, c.ambito || PERSONAL]));
  const l = db.movimientos.filter((m) => (E.enAmbito(m, ambito) || (m.tipo === "transferencia" && de[m.cuenta_destino] === ambito)) && (!ym || E.mes(m.fecha) === ym) && (!tipo || m.tipo === tipo) && (!cuenta || m.cuenta === cuenta || m.cuenta_destino === cuenta) && (!q || E.norm([m.descripcion, m.categoria, m.cuenta, m.cliente, m.monto].join(" ")).includes(E.norm(q)))).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.created_at || "9").localeCompare(a.created_at || "9"));
  const dias = {}; l.slice(0, max).forEach((m) => (dias[m.fecha] ||= []).push(m));
  return <main><div className="filtros"><input type="search" aria-label="Buscar" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} /><Sel aria-label="Mes" v={ym} set={setM} op={[["", "Todos los meses"], ...meses.map((m) => [m, mesLargo(m)])]} /><Sel aria-label="Tipo" v={tipo} set={setT} op={[["", "Todo tipo"], ["gasto", "Gastos"], ["ingreso", "Ingresos"], ["transferencia", "Entre cuentas"], ["pago_deuda", "Deudas"]]} /><Sel aria-label="Cuenta" v={cuenta} set={setC} op={[["", "Todas las cuentas"], ...opCuentas(db)]} /></div>
    <p className="sub">{l.length} {l.length === 1 ? "movimiento" : "movimientos"}. Entró {plata(E.sum(l.filter((m) => m.tipo === "ingreso"), (m) => Number(m.monto)))}, salió {plata(E.sum(l.filter((m) => m.tipo === "gasto" || m.tipo === "pago_deuda"), (m) => Number(m.monto)))}.</p>
    {Object.entries(dias).map(([f, ms]) => <Sec key={f} t={`${E.corta(f)}${f === hoy ? ", hoy" : ""}`} c="dia"><ul className="lista">{ms.map((m) => <li key={m.id}><span className="ico2">{EMO[m.categoria] || "✨"}</span><button className="info" onClick={() => setModal(<FormMov m={m} />)}><b>{m.descripcion || m.categoria}</b><small>{m.tipo === "transferencia" ? `${m.cuenta} → ${m.cuenta_destino}` : `${m.categoria}. ${m.cuenta}`}{m.cliente && `. ${m.cliente}`}{ambito === "Todos" && m.tipo !== "transferencia" && `. ${nomAmb(m.ambito || PERSONAL)}`}</small></button><span className={"val " + (m.tipo === "ingreso" ? "mas" : "")}>{m.tipo === "ingreso" ? "+" : m.tipo === "transferencia" ? "" : "−"}{plata(Number(m.monto))}</span></li>)}</ul></Sec>)}
    {l.length > max && <button className="txt" onClick={() => setMax(max + 200)}>Ver más</button>}{!l.length && <p className="vacio">Nada con esos filtros.</p>}</main>;
}
function Cobros() {
  const { db, hoy, ambito, setModal } = usar(), l = E.cobros(db, ambito, hoy), ab = l.filter((c) => c.saldo > 0), g = (e) => ab.filter((c) => c.estado === e), s = (x) => plata(E.sum(x, (c) => c.saldo));
  return <main><div className="cab"><button className="pri" onClick={() => setModal(<FormCobro />)}>Nuevo cobro</button></div><div className="kpis k3"><Kpi c="hero" e="💰" t="Total por cobrar" v={s(ab)} n={`${ab.length} cobros`} /><Kpi e="🔴" c={g("Vencido").length ? "baja" : ""} t="Vencido" v={s(g("Vencido"))} n={g("Vencido").length === 1 ? "1 cobro por gestionar" : `${g("Vencido").length} cobros por gestionar`} /><Kpi e="🗓️" t="Próximos 30 días" v={s(g("Pendiente").filter((c) => c.dias <= 30))} n="Si pagan a tiempo" /></div>{ambito === PERSONAL && <p className="nota">Estás viendo solo lo personal. Los cobros a clientes están en Empresa.</p>}
    {["Vencido", "Pendiente"].map((e) => g(e).length > 0 && <Sec key={e} e={e === "Vencido" ? "🔴" : "🟡"} t={e === "Vencido" ? "Vencidos" : "Pendientes"}><ul className="lista">{g(e).map((c) => <FilaCobro key={c.id} c={c} />)}</ul></Sec>)}{!ab.length && <p className="vacio">No tienes cobros pendientes. Crea uno cuando cierres una venta.</p>}{l.length > ab.length && <details><summary>Cobros pagados ({l.length - ab.length})</summary><ul className="lista">{l.filter((c) => !c.saldo).reverse().map((c) => <FilaCobro key={c.id} c={c} />)}</ul></details>}</main>;
}
function Pagos() {
  const { db, hoy, ambito, setModal } = usar(), [ym, setM] = useState(E.mes(hoy)); const fin = E.addDays(E.addMes(ym, 1) + "-01", -1), l = E.pagos(db, ambito, ym + "-01", fin, hoy).filter((p) => p.fecha >= ym + "-01"), viejos = ym === E.mes(hoy) ? E.pagos(db, ambito, E.addDays(hoy, -62), ym + "-01", hoy).filter((p) => p.fecha < ym + "-01" && p.estado === "Vencido") : [];
  const s = (x) => plata(E.sum(x, (p) => p.monto)), falta = [...viejos, ...l].filter((p) => p.estado !== "Pagado"), deudas = db.deudas.filter((d) => E.enAmbito(d, ambito) && E.saldoDeuda(d) > 0);
  return <main><div className="cab"><div className="fila"><button className="pri" onClick={() => setModal(<FormFijo />)}>Pago fijo</button><button className="pri fan2" onClick={() => setModal(<FormDeuda />)}>Deuda</button></div></div><div className="mesnav"><button onClick={() => setM(E.addMes(ym, -1))}>Anterior</button><b>{mesLargo(ym)}</b><button onClick={() => setM(E.addMes(ym, 1))}>Siguiente</button></div>
    <div className="kpis k3"><Kpi c="hero" e="⏳" t="Falta pagar" v={s(falta)} n={`${falta.length} pagos`} /><Kpi e="✅" c="sube" t="Pagado" v={s(l.filter((p) => p.estado === "Pagado"))} n="Este mes" /><Kpi e="💳" t="Deuda total" v={plata(E.sum(deudas, E.saldoDeuda))} n={`${deudas.length} activas`} /></div>
    {falta.length > 0 && <Sec e="⏳" t="Por pagar"><ul className="lista">{falta.map((p) => <FilaPago key={p.id} p={p} />)}</ul></Sec>}{l.some((p) => p.estado === "Pagado") && <Sec e="✅" t="Pagados"><ul className="lista">{l.filter((p) => p.estado === "Pagado").map((p) => <FilaPago key={p.id} p={p} />)}</ul></Sec>}{!l.length && !falta.length && <p className="vacio">No hay pagos este mes.</p>}
    {deudas.length > 0 && <Sec e="💳" t="Deudas"><ul className="avance">{deudas.map((d) => <li key={d.id}><button onClick={() => setModal(<FormDeuda x={d} />)}><span><b>{d.entidad}</b><b>{plata(E.saldoDeuda(d))}</b></span><i className="pista"><i style={{ width: `${(d.cuotas_pagadas / d.cuotas_totales) * 100}%` }} /></i><small>{d.cuotas_pagadas} de {d.cuotas_totales} cuotas. Termina {mesLargo(E.mes(E.fechaCuota(d, d.cuotas_totales - 1)))}.</small></button></li>)}</ul></Sec>}</main>;
}
function Cuentas() {
  const { pan, db, ambito, setModal } = usar(), ocultas = db.cuentas.filter((c) => c.activa === false && E.enAmbito(c, ambito)); const G = ambito === "Todos" ? [EMPRESA, PERSONAL] : [ambito];
  return <main><div className="cab"><button className="pri" onClick={() => setModal(<FormCuenta />)}>Nueva cuenta</button></div><p className="sub">{plata(pan.saldo)} en total. Toca una cuenta para cuadrarla con el saldo real.</p><div className="col2">{G.map((a) => { const l = pan.cuentas.filter((c) => (c.ambito || PERSONAL) === a); return <Sec key={a} e={a === EMPRESA ? "🏢" : "👤"} t={`${nomAmb(a)}: ${plata(E.sum(l, (c) => c.saldo))}`}><ul className="lista">{l.map(({ saldo, ...c }) => <li key={c.id}><span className="ico2">{{ Efectivo: "💵", "Billetera digital": "📱", Ahorro: "🐷" }[c.tipo] || "🏦"}</span><button className="info" onClick={() => setModal(<FormCuenta x={c} />)}><b>{c.nombre}</b><small>{c.tipo}</small></button><span className={"val " + (saldo < 0 ? "neg" : "")}>{plata(saldo)}</span></li>)}</ul>{!l.length && <p className="vacio">Sin cuentas.</p>}</Sec>; })}</div>{ocultas.length > 0 && <details><summary>Inactivas ({ocultas.length})</summary><ul className="lista">{ocultas.map((c) => <li key={c.id}><button className="info" onClick={() => setModal(<FormCuenta x={c} />)}><b>{c.nombre}</b></button></li>)}</ul></details>}</main>;
}
function Planes() {
  const { db, hoy, ambito, setModal } = usar(), pr = E.presupuestos(db, ambito, E.mes(hoy)), me = db.metas.filter((g) => E.enAmbito(g, ambito));
  return <main><div className="col2"><Sec e="🚦" t="Presupuestos del mes" accion={<button className="txt" onClick={() => setModal(<FormPres />)}>Agregar</button>}>{pr.length ? <ul className="avance">{pr.map((p) => <li key={p.id} className={p.pct > 1 ? "pasado" : ""}><button onClick={() => setModal(<FormPres x={p} />)}><span><b>{p.categoria}</b><b>{plata(p.gastado)}</b></span><i className="pista"><i style={{ width: `${Math.min(100, p.pct * 100)}%` }} /></i><small>{p.pct > 1 ? `Te pasaste por ${plata(p.gastado - p.limite)}` : `Quedan ${plata(p.limite - p.gastado)}`} de {plata(Number(p.limite))}. {nomAmb(p.ambito || PERSONAL)}</small></button></li>)}</ul> : <p className="vacio">Pon un límite a las categorías que se te salen de control.</p>}</Sec>
    <Sec e="🎯" t="Metas de ahorro" accion={<button className="txt" onClick={() => setModal(<FormMeta />)}>Agregar</button>}>{me.length ? <ul className="avance">{me.map((g) => { const falta = Math.max(0, g.objetivo - g.actual), n = g.fecha_limite ? Math.max(1, Math.ceil(E.diffDays(hoy, g.fecha_limite) / 30.4)) : 0; return <li key={g.id}><button onClick={() => setModal(<FormMeta x={g} />)}><span><b>{g.nombre}</b><b>{plata(Number(g.actual))}</b></span><i className="pista"><i style={{ width: `${Math.min(100, (g.actual / g.objetivo) * 100)}%` }} /></i><small>{falta ? `Faltan ${plata(falta)}${n ? `: ${plata(falta / n)} al mes hasta ${E.corta(g.fecha_limite)}` : ""}` : "Meta cumplida"}</small></button></li>; })}</ul> : <p className="vacio">Empieza por un fondo de emergencia.</p>}</Sec></div></main>;
}
function Informes() {
  const { db, hoy, ambito, pan, decir } = usar(), [ym, setM] = useState(E.mes(hoy)), r = E.resultado(db, ambito, ym), a = E.resultado(db, ambito, E.addMes(ym, -1)); const serie = [5, 4, 3, 2, 1, 0].map((k) => E.resultado(db, ambito, E.addMes(ym, -k)));
  const dif = (x, y) => (y ? `${x >= y ? "+" : "−"}${Math.abs(Math.round((x / y - 1) * 100))} % frente a ${MESES[+E.addMes(ym, -1).slice(5) - 1]}` : "Sin mes anterior para comparar");
  const texto = `Finanzas ${nomAmb(ambito).toLowerCase()}, ${mesLargo(ym)}\nEntró ${plata(r.ingresos)}\nGastos ${plata(r.gastos)}\nCuotas de deuda ${plata(r.deuda)}\nResultado ${plata(r.neto)}\nSaldo hoy ${plata(pan.saldo)}\nPor cobrar ${plata(pan.porCobrar)}\nDeuda pendiente ${plata(pan.deudas)}`;
  return <main><div className="cab"><div className="fila">{!DEMO && <button className="pri" onClick={() => exportarExcel(db, ambito, ym, hoy)}>Descargar Excel</button>}<button className="pri fan2" onClick={() => navigator.clipboard.writeText(texto).then(() => decir("Resumen copiado"), () => decir("No se pudo copiar"))}>Copiar resumen</button></div></div><div className="mesnav"><button onClick={() => setM(E.addMes(ym, -1))}>Anterior</button><b>{mesLargo(ym)}</b><button disabled={ym >= E.mes(hoy)} onClick={() => setM(E.addMes(ym, 1))}>Siguiente</button></div>
    <div className="kpis k3"><Kpi c="hero" e="📈" t="Resultado" v={plata(r.neto)} n={r.ingresos ? `${Math.round((r.neto / r.ingresos) * 100)} % de lo que entró` : "Sin ingresos"} /><Kpi e="💰" c="sube" t="Entró" v={plata(r.ingresos)} n={dif(r.ingresos, a.ingresos)} /><Kpi e="💸" t="Salió" v={plata(r.gastos + r.deuda)} n={dif(r.gastos + r.deuda, a.gastos + a.deuda)} /></div>
    <Sec e="📈" t="Seis meses"><Meses key={ym + ambito} datos={serie} /></Sec><div className="col2"><Sec e="🧾" t="Gastos por categoría"><Barras l={E.porCampo(db, ambito, ym, "gasto", "categoria")} vacio="Sin gastos." /></Sec><Sec e="💰" t={ambito === PERSONAL ? "Ingresos por categoría" : "Ingresos por cliente"}><Barras l={E.porCampo(db, ambito, ym, "ingreso", ambito === PERSONAL ? "categoria" : "cliente")} vacio="Sin ingresos." /></Sec></div></main>;
}
function Ajustes() {
  const { ses, decir, db } = usar(), c = config() || {}, fija = !!window.FINANZAS_CONFIG?.url, [url, setU] = useState(c.url || ""), [key, setK] = useState(c.key || ""), [e, setE] = useState(""), [p, setP] = useState(""), [hay, setHay] = useState(pin.hay());
  if (DEMO) return <main><p className="vacio">En la versión publicada, aquí conectas Supabase, pones el PIN y haces copias de seguridad.</p></main>;
  const bajar = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: "application/json" })); a.download = `copia-finanzas-${E.iso(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const subir = async (ev) => { try { const d = JSON.parse(await ev.target.files[0].text()); if (!Array.isArray(d.movimientos) || !Array.isArray(d.cuentas)) throw 0; const ops = Object.keys(db).flatMap((t) => (d[t] || []).filter((r) => r.id).map((row) => ({ t, row }))); store.escribir(ops); decir(`${ops.length} registros restaurados`); } catch { decir("Ese archivo no es una copia válida"); } ev.target.value = ""; };
  return <main><div className="col2"><Sec e="☁️" t="Nube">{ses ? <><p>Conectado como <b>{ses.user.email}</b>. {store.estado === "ok" && "Todo está sincronizado."}</p><button className="pri fan2" onClick={() => sb.auth.signOut().then(() => location.reload())}>Cerrar sesión</button></> : <form onSubmit={(ev) => { ev.preventDefault(); const u = url.trim().replace(/\/$/, ""), k = key.trim(), m = validar(u, k); if (m) return setE(m); ls.set("fin2:config", { url: u, key: k }); location.reload(); }}><p>Ahora tus datos están solo en este dispositivo. Conecta Supabase para verlos en el celular, en el computador y desde Claude.</p><label>URL del proyecto<input value={url} disabled={fija} onChange={(x) => setU(x.target.value)} placeholder="https://xxxx.supabase.co" /></label><label>Llave publicable<input value={key} disabled={fija} onChange={(x) => setK(x.target.value)} placeholder="sb_publishable_…" /></label><p role="alert" className="nota aten">{e}</p><button className="pri">Conectar</button></form>}</Sec>
    <Sec e="🔐" t="PIN de este dispositivo"><p>{hay ? "El PIN está activo. Se pide al abrir y después de 2 minutos fuera." : "Agrega 6 números para bloquear la pantalla."}</p><form className="fila" onSubmit={async (ev) => { ev.preventDefault(); if (hay) { pin.quitar(); setHay(false); return decir("PIN desactivado"); } if (!/^\d{6}$/.test(p)) return decir("El PIN debe tener 6 números"); await pin.poner(p); setHay(true); setP(""); decir("PIN activado"); }}>{!hay && <input aria-label="PIN nuevo" type="password" inputMode="numeric" maxLength="6" value={p} onChange={(x) => setP(x.target.value)} />}<button className="pri fan2">{hay ? "Quitar PIN" : "Activar PIN"}</button></form></Sec>
    <Sec e="💾" t="Copia de seguridad"><div className="fila"><button className="pri fan2" onClick={bajar}>Descargar copia</button><label className="pri fan2 arch">Restaurar<input type="file" accept="application/json" onChange={subir} /></label></div></Sec></div></main>;
}
createRoot(document.getElementById("raiz")).render(<Raiz />);
