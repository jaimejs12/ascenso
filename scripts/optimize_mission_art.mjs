// Convierte las ilustraciones de ../inspo en fondos ligeros para las tarjetas de misión.
// Uso: node scripts/optimize_mission_art.mjs
import sharp from "sharp";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dirname, "..", "..", "inspo");
const OUT = join(import.meta.dirname, "..", "public", "missions");
const FILES = {
  gimnasio: "gimnasio.jpeg",
  running: "running.jpeg",
  lectura: "lectura.png",
  flexiones: "flexiones.png",
  estiramientos: "estiramientos.jpeg",
  postura: "postura.jpeg",
  dormir: "dormir.jpeg",
  agua: "agua.jpeg",
};

mkdirSync(OUT, { recursive: true });
for (const [name, file] of Object.entries(FILES)) {
  const out = join(OUT, `${name}.webp`);
  await sharp(join(SRC, file)).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
  console.log(`${name}.webp ${(statSync(out).size / 1024).toFixed(0)} KB`);
}
