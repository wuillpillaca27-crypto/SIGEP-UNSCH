import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export const FUENTES = Object.freeze({
  inicio: 'docs/05-documentacion-integral/README.md',
  api: 'server/openapi.json',
  capacidad: 'specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md',
});

export async function resolverFuente(raiz = ROOT, rutaRelativa) {
  const normalizada = String(rutaRelativa ?? '').replaceAll('\\', '/');
  if (!Object.values(FUENTES).includes(normalizada)) {
    throw new Error(`Fuente no autorizada: ${rutaRelativa}`);
  }

  const absoluta = path.resolve(raiz, normalizada);
  const desdeRaiz = path.relative(path.resolve(raiz), absoluta);
  if (desdeRaiz.startsWith('..') || path.isAbsolute(desdeRaiz)) {
    throw new Error(`La fuente sale del repositorio: ${rutaRelativa}`);
  }

  try {
    await access(absoluta, constants.R_OK);
  } catch {
    throw new Error(`La fuente requerida no existe o no se puede leer: ${normalizada}`);
  }
  return absoluta;
}

export async function leerFuente(raiz = ROOT, rutaRelativa) {
  const absoluta = await resolverFuente(raiz, rutaRelativa);
  return readFile(absoluta, 'utf8');
}

export async function leerOpenApi(raiz = ROOT) {
  const contenido = await leerFuente(raiz, FUENTES.api);
  let openapi;
  try {
    openapi = JSON.parse(contenido);
  } catch (error) {
    throw new Error(`JSON inválido en ${FUENTES.api}: ${error.message}`);
  }
  if (!openapi || typeof openapi !== 'object' || typeof openapi.openapi !== 'string' || !openapi.info || !openapi.paths) {
    throw new Error(`Documento OpenAPI incompleto en ${FUENTES.api}`);
  }
  return openapi;
}

export async function verificarFuentes(raiz = ROOT) {
  const [inicio, api, capacidad] = await Promise.all([
    leerFuente(raiz, FUENTES.inicio),
    leerOpenApi(raiz),
    leerFuente(raiz, FUENTES.capacidad),
  ]);
  if (!inicio.trim()) throw new Error(`La fuente está vacía: ${FUENTES.inicio}`);
  if (!capacidad.trim()) throw new Error(`La fuente está vacía: ${FUENTES.capacidad}`);
  return { inicio, api, capacidad };
}
