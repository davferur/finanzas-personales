import { createClient } from "@supabase/supabase-js";
import { demo } from "./demo.js";
export const TABLAS = ["cuentas", "movimientos", "gastos_fijos", "deudas", "metas", "presupuestos", "cobros"];
export const vacio = () => Object.fromEntries(TABLAS.map((t) => [t, []]));
export const uid = () => crypto.randomUUID();
export const DEMO = !!window.FINANZAS_DEMO;
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
export { ls };

export function config() { const c = window.FINANZAS_CONFIG || {}; return c.url && c.key ? c : ls.get("fin2:config"); }
/** Rechaza llaves secretas: dan acceso total a la base y nunca deben ir en una página web. */
export function validar(url, key) {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) return "La URL debe verse así: https://xxxx.supabase.co";
  if (key.startsWith("sb_secret_")) return "Esa es la llave secreta. Usa la publicable (sb_publishable_…).";
  if (key.startsWith("eyJ")) { try { const r = JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); if (r.role !== "anon") return "Esa llave no es la «anon public»."; if (!url.includes(r.ref)) return "La URL y la llave son de proyectos distintos."; } catch { return "La llave está incompleta."; } }
  else if (!key.startsWith("sb_publishable_")) return "La llave debe empezar por sb_publishable_ o eyJ.";
  return "";
}
const cfg = DEMO ? null : config();
export const sb = cfg ? createClient(cfg.url, cfg.key) : null;

class Store {
  constructor() { this.db = vacio(); this.cola = []; this.user = null; this.subs = new Set(); this.estado = "local"; this.error = ""; this.v = 0; }
  sub = (f) => { this.subs.add(f); return () => this.subs.delete(f); };
  snap = () => this.v;
  emit() { this.v++; this.subs.forEach((f) => f()); }
  key(k) { return `fin2:${this.user || "local"}:${k}`; }
  persist() { if (!DEMO) { ls.set(this.key("db"), this.db); ls.set(this.key("cola"), this.cola); } }
  async abrir(user) {
    this.user = user; this.db = DEMO ? demo() : { ...vacio(), ...(ls.get(this.key("db")) || {}) }; this.cola = DEMO ? [] : ls.get(this.key("cola")) || [];
    this.emit();
    if (user) {
      await this.sync();
      this.canal?.unsubscribe();
      let t; const luego = () => { clearTimeout(t); t = setTimeout(() => this.sync(), 600); };
      this.canal = sb.channel("finanzas"); TABLAS.forEach((table) => this.canal.on("postgres_changes", { event: "*", schema: "public", table, filter: `user_id=eq.${user}` }, luego)); this.canal.subscribe();
    }
  }
  aplicar(op, db = this.db) { const l = db[op.t].filter((x) => x.id !== op.id); return { ...db, [op.t]: op.row ? [...l, op.row] : l }; }
  /** Cambios en lote: {t, row} guarda, {t, id} borra. Se ven al instante y se suben después. */
  escribir(ops) {
    for (const o of ops) {
      const op = o.row ? { t: o.t, id: o.row.id, row: { ...o.row, ...(this.user ? { user_id: this.user } : {}) } } : { t: o.t, id: o.id };
      this.db = this.aplicar(op);
      if (this.user) this.cola = [...this.cola, { ...op, n: uid() }];
    }
    this.persist(); this.emit(); if (this.user) this.sync();
  }
  sync() { this.otra = true; return (this.enCurso ||= this._sync().finally(() => { this.enCurso = null; })); }
  async _sync() {
    while (this.otra) {
      this.otra = false; this.estado = "sincronizando"; this.emit(); let fallo = "";
      for (const op of [...this.cola]) {
        const { error } = op.row ? await sb.from(op.t).upsert(op.row) : await sb.from(op.t).delete().eq("id", op.id);
        if (error && error.code !== "23505") { fallo = error.message; if (!error.code) break; continue; }
        this.cola = this.cola.filter((x) => x.n !== op.n); this.persist();
      }
      try {
        const db = vacio();
        await Promise.all(TABLAS.map(async (t) => { for (let i = 0; ; i += 1000) { const { data, error } = await sb.from(t).select("*").eq("user_id", this.user).order("id").range(i, i + 999); if (error) throw error; db[t].push(...data); if (data.length < 1000) break; } }));
        this.db = this.cola.reduce((d, op) => this.aplicar(op, d), db);
      } catch (e) { fallo ||= e.message; }
      this.error = /fetch|network/i.test(fallo) ? "Sin conexión. Tus cambios quedan guardados aquí." : /relation|schema cache|column/i.test(fallo) ? "Falta ejecutar supabase/esquema.sql en Supabase." : fallo;
      this.estado = fallo ? "error" : "ok"; this.persist(); this.emit();
    }
  }
  datosLocales() { const d = ls.get("fin2:local:db"); return d && TABLAS.some((t) => d[t]?.length) ? d : null; }
  subirLocales() { const d = this.datosLocales(); if (!d) return; this.escribir(TABLAS.flatMap((t) => (d[t] || []).map((row) => ({ t, row })))); ls.del("fin2:local:db"); }
}
export const store = new Store();
if (typeof window !== "undefined") { window.addEventListener("online", () => store.user && store.sync()); setInterval(() => store.user && store.cola.length && store.sync(), 30000); }

// PIN: solo bloquea la pantalla de este dispositivo. La protección real es el usuario de Supabase con RLS.
const hash = async (p, s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s + p)))].map((b) => b.toString(16).padStart(2, "0")).join("");
export const pin = { hay: () => !DEMO && !!ls.get("fin2:pin"), async poner(p) { const s = uid(); ls.set("fin2:pin", { s, h: await hash(p, s) }); }, async ok(p) { const x = ls.get("fin2:pin"); return !!x && (await hash(p, x.s)) === x.h; }, quitar: () => ls.del("fin2:pin") };
