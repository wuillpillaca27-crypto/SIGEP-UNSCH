import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { generarSitio } from '../../tools/pages/scripts/generar-sitio.mjs';
import { ROOT } from '../../tools/pages/scripts/fuentes.mjs';

test('el sitio completo navega entre las tres rutas bajo el subdirectorio Pages', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-full-'));
  const outputDir = path.join(temp, 'site');
  try {
    await generarSitio({ raiz: ROOT, destino: outputDir, repoUrl: 'https://github.com/organizacion/SIGEP-UNSCH' });
    for (const [file, links] of [
      ['index.html', ['href="api/"', 'href="capacidad/"']],
      ['api/index.html', ['href="../"', 'href="../capacidad/"']],
      ['capacidad/index.html', ['href="../"', 'href="../api/"']],
    ]) {
      const html = await readFile(path.join(outputDir, file), 'utf8');
      for (const link of links) assert.ok(html.includes(link), `${file} no contiene ${link}`);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('el workflow declara los filtros, permisos mínimos, grupo y acciones Pages', async () => {
  const workflow = await readFile(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /branches:\s*\[?main\]?/);
  assert.match(workflow, /docs\/\*\*/);
  assert.match(workflow, /specs\/031-\*\/resultados\/\*\*/);
  assert.match(workflow, /server\/openapi\.json/);
  assert.match(workflow, /actions\/upload-pages-artifact@/);
  assert.match(workflow, /actions\/deploy-pages@/);
  assert.match(workflow, /contents:\s*read/);
  assert.match(workflow, /pages:\s*write/);
  assert.match(workflow, /id-token:\s*write/);
  assert.match(workflow, /group:\s*pages/);
  assert.match(workflow, /PAGES_OUTPUT_DIR/);
  assert.match(workflow, /actions\/checkout@/);
  assert.match(workflow, /actions\/setup-node@/);
});
