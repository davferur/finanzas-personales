// Genera index.html (la app) y previa.html (vista previa con datos inventados) en un solo archivo cada uno.
import { build } from "esbuild"; import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
const r = await build({ entryPoints: ["src/app.jsx"], bundle: true, minify: true, write: false, format: "iife", target: "es2022", charset: "utf8", legalComments: "none", define: { "process.env.NODE_ENV": '"production"' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"), css = readFileSync("src/estilo.css", "utf8");
const pag = (antes, extra = "") => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Finanzas</title>${extra}<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap"><style>${css}</style></head><body><div id="raiz"></div>${antes}<script>${js}</script></body></html>`;
mkdirSync("public", { recursive: true });
writeFileSync("public/index.html", pag('<script src="config.js"></script>', '<link rel="manifest" href="manifest.json"><meta name="theme-color" content="#00012e"><link rel="icon" href="icono.svg">'));
if (!existsSync("public/config.js")) copyFileSync("config.ejemplo.js", "public/config.js");
writeFileSync("previa.html", pag("<script>window.FINANZAS_DEMO=true</script>", '<meta name="claude:search" content="Vista previa interactiva de una aplicación de finanzas en pesos colombianos. Separa empresa y personal, proyecta el saldo a 30 días y maneja cobros, pagos, cuentas, presupuestos e informes con datos inventados.">'));
console.log("Listo", Math.round(js.length / 1024) + " KB");
