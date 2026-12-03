import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { ROOT, verificarFuentes } from './fuentes.mjs';
import { obtenerUrlRepositorio } from './markdown.mjs';

const RUTAS_PUBLICAS = new Set(['/', '/api/', '/capacidad/']);

function validarDestinoTemporal(destino) {
  const baseTemp = path.resolve(os.tmpdir());
  const absoluto = path.resolve(destino);
  const relativo = path.relative(baseTemp, absoluto);
  if (!relativo || relativo === '.' || relativo.startsWith('..') || path.isAbsolute(relativo)) {
    throw new Error(`PAGES_OUTPUT_DIR debe ser una subcarpeta dedicada de ${baseTemp}`);
  }
  return absoluto;
}

async function cargarGeneradores(directorio) {
  const nombres = (await readdir(directorio, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.mjs'))
    .map((entry) => entry.name)
    .sort();
  const modulos = await Promise.all(nombres.map((nombre) => import(pathToFileURL(path.join(directorio, nombre)).href)));
  const rutas = new Set();
  for (const modulo of modulos) {
    if (!RUTAS_PUBLICAS.has(modulo.ruta) || typeof modulo.generar !== 'function' || rutas.has(modulo.ruta)) {
      throw new Error(`Módulo de página inválido o duplicado: ${modulo.ruta ?? 'sin ruta'}`);
    }
    rutas.add(modulo.ruta);
  }
  const faltantes = [...RUTAS_PUBLICAS].filter((ruta) => !rutas.has(ruta));
  if (faltantes.length) throw new Error(`Faltan módulos para las rutas: ${faltantes.join(', ')}`);
  return modulos;
}

export async function generarSitio({ raiz = ROOT, destino = process.env.PAGES_OUTPUT_DIR, repoUrl } = {}) {
  if (!destino) throw new Error('Configure PAGES_OUTPUT_DIR con una carpeta temporal para la salida estática.');
  const outputDir = validarDestinoTemporal(destino);

  await verificarFuentes(raiz);
  const urlRepositorio = repoUrl ?? obtenerUrlRepositorio(raiz);
  const directorioScripts = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pages');
  const generadores = await cargarGeneradores(directorioScripts);

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(path.join(outputDir, 'assets'), { recursive: true });
  await cp(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'estilos.css'), path.join(outputDir, 'assets', 'site.css'));

  const contexto = { raiz, outputDir, repoUrl: urlRepositorio };
  for (const modulo of generadores) await modulo.generar(contexto);
  return outputDir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generarSitio().then((salida) => {
    process.stdout.write(`Sitio estático generado en ${salida}\n`);
  }).catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
