import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FUENTES, resolverFuente, leerOpenApi } from '../../tools/pages/scripts/fuentes.mjs';

test('la lista de fuentes contiene solo los tres documentos autorizados', () => {
  assert.deepEqual(Object.values(FUENTES), [
    'docs/05-documentacion-integral/README.md',
    'server/openapi.json',
    'specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md',
  ]);
});

test('resolverFuente rechaza rutas no autorizadas y escapes del repositorio', async () => {
  await assert.rejects(resolverFuente(process.cwd(), '../../.env'), /no autorizada/i);
  await assert.rejects(resolverFuente(process.cwd(), 'server/src/index.js'), /no autorizada/i);
});

test('resolverFuente rechaza una fuente autorizada que no existe', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-fuentes-'));
  try {
    await assert.rejects(resolverFuente(temp, FUENTES.inicio), /no existe/i);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('leerOpenApi rechaza JSON inválido y no muta el original', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-openapi-'));
  const file = path.join(temp, FUENTES.api);
  await mkdir(path.dirname(file), { recursive: true });
  try {
    await writeFile(file, '{invalid');
    await assert.rejects(leerOpenApi(temp), /JSON inválido/i);
    await writeFile(file, JSON.stringify({ openapi: '3.0.3', info: {}, paths: {}, servers: [{ url: 'http://localhost' }] }));
    const source = await leerOpenApi(temp);
    assert.equal(source.servers[0].url, 'http://localhost');
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
