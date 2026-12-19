/**
 * Genera las capturas de la introducción (public/intro/*.webp) con los datos
 * de prueba del laboratorio.
 *
 * Requisitos: `npm run dev` en marcha con NEXT_PUBLIC_LOCAL_MODE=1 y Chrome
 * instalado. Uso: node scripts/intro-shots.mjs [http://localhost:3000]
 *
 * No necesita dependencias: habla con Chrome por el protocolo de DevTools
 * (WebSocket nativo de Node 22) y convierte a WebP con sharp.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = path.resolve("public/intro");
const PORT = 9333;
const W = 390;
const H = 844;

const CHROME = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error("No encuentro Chrome (define CHROME_PATH).");

/** Qué capturar: escenario del laboratorio → pantallas. */
const SHOTS = [
  { scenario: "Lunes 21 dic", shots: [["hoy-e", "/"], ["personaje-e", "/personaje"]] },
  { scenario: "1 mes perfecto", shots: [["hoy-d", "/"], ["personaje-d", "/personaje"]] },
  { scenario: "3 meses al 85 %", shots: [["hoy-c", "/"], ["personaje-c", "/personaje"], ["ranking", "/ranking"], ["entreno", "/entreno"]] },
  { scenario: "Prueba de rango A: último día", shots: [["hoy-b", "/"], ["personaje-b", "/personaje"], ["prueba", "/", "PRUEBA"]] },
  { scenario: "6 meses perfectos", shots: [["hoy-a", "/"], ["personaje-a", "/personaje"], ["semana", "/semana"], ["progreso", "/progreso"]] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(path.join(tmpdir(), "ascenso-shots-"));
  const chrome = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--hide-scrollbars",
    "--mute-audio",
    "about:blank",
  ]);
  try {
    let targets;
    for (let i = 0; i < 50 && !targets; i++) {
      try {
        targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      } catch {
        await sleep(200);
      }
    }
    const page = targets.find((t) => t.type === "page");
    const cdp = await connect(page.webSocketDebuggerUrl);
    await cdp("Page.enable");
    await cdp("Runtime.enable");
    await cdp("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 2, mobile: true });

    const go = async (url) => {
      await cdp("Page.navigate", { url: BASE + url });
      await waitFor(cdp, "document.readyState === 'complete' && !document.body.innerText.includes('Cargando')", 60_000);
    };
    const js = async (expression) =>
      (await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

    // Sin introducción, sin sonido.
    await go("/ajustes");
    await js(`localStorage.setItem("ascenso:contract", JSON.stringify({signedAt:new Date().toISOString(),name:"Demo",id:"ASC-SHOT"}));
              localStorage.setItem("ascenso:fx", JSON.stringify({sound:false,haptics:false})); true`);

    for (const group of SHOTS) {
      await go("/ajustes");
      await waitFor(cdp, `document.body.innerText.includes(${JSON.stringify(group.scenario)})`, 60_000);
      await js(`[...document.querySelectorAll("button")].find(b => b.innerText.includes(${JSON.stringify(group.scenario)})).click(); true`);
      await sleep(4000); // carga y recarga
      for (const [name, url, scrollY = 0] of group.shots) {
        await go(url);
        await sleep(3500); // animaciones de entrada y datos de entrenos
        await js(`document.querySelectorAll("[role=status], .notice-stack, nextjs-portal, a[href='/ajustes'][class*='fixed']").forEach(n => n.remove());
                  [...document.querySelectorAll("a")].filter(a => a.innerText.startsWith("DEMO")).forEach(a => a.remove()); ${typeof scrollY === "string"
                    ? `{ const el = [...document.querySelectorAll("section, div.sys-panel")].find(e => e.innerText.includes(${JSON.stringify(scrollY)}));
                         const h = document.querySelector("header")?.offsetHeight ?? 0;
                         if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - h - 8); }`
                    : `window.scrollTo(0, ${scrollY});`} true`);
        await sleep(600);
        const { data } = await cdp("Page.captureScreenshot", { format: "png" });
        await sharp(Buffer.from(data, "base64")).webp({ quality: 78 }).toFile(path.join(OUT, `${name}.webp`));
        console.log("✓", name);
      }
    }
    // Deja el navegador de pruebas limpio.
    await go("/ajustes");
  } finally {
    chrome.kill();
    await sleep(500);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      /* Chrome aún cerrando */
    }
  }
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    }
  };
  return (method, params = {}) =>
    new Promise((res, rej) => {
      const n = ++id;
      pending.set(n, { res, rej });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
}

async function waitFor(cdp, expression, timeout) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      const r = await cdp("Runtime.evaluate", { expression, returnByValue: true });
      if (r.result.value === true) return;
    } catch {
      /* navegando */
    }
    await sleep(250);
  }
  throw new Error(`Tiempo agotado esperando: ${expression}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
