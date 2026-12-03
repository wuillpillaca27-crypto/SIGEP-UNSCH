import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../../tools/pages/scripts/fuentes.mjs';
import { generar } from '../../tools/pages/scripts/pages/api.mjs';

test('API conserva el contrato, omite servers y deshabilita toda ejecución', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-api-'));
  const outputDir = path.join(temp, 'site');
  try {
    await generar({ raiz: ROOT, outputDir });
    const published = JSON.parse(await readFile(path.join(outputDir, 'assets/openapi.json'), 'utf8'));
    const source = JSON.parse(await readFile(path.join(ROOT, 'server/openapi.json'), 'utf8'));
    const html = await readFile(path.join(outputDir, 'api/index.html'), 'utf8');
    const config = await readFile(path.join(outputDir, 'assets/swagger-ui-init.js'), 'utf8');
    assert.equal(published.openapi, source.openapi);
    assert.deepEqual(published.info, source.info);
    assert.deepEqual(published.paths, source.paths);
    assert.deepEqual(published.components, source.components);
    assert.equal(Object.hasOwn(published, 'servers'), false);
    assert.match(config, /supportedSubmitMethods\s*:\s*\[\s*\]/);
    assert.match(config, /validatorUrl\s*:\s*null/);
    assert.match(config, /\.\.\/assets\/openapi\.json/);
    assert.match(html, /\.\.\/assets\/swagger-ui\/swagger-ui-bundle\.js/);
    assert.doesNotMatch(html, /Try it out/i);
    assert.doesNotMatch(html, /validator\.swagger\.io|127\.0\.0\.1:8000/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
