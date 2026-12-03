import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../../tools/pages/scripts/fuentes.mjs';
import { generar } from '../../tools/pages/scripts/pages/capacidad.mjs';

test('Capacidad conserva resultados, tabla y limitaciones del documento fuente', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-capacidad-'));
  const outputDir = path.join(temp, 'site');
  try {
    await generar({ raiz: ROOT, outputDir, repoUrl: 'https://github.com/organizacion/SIGEP-UNSCH' });
    const html = await readFile(path.join(outputDir, 'capacidad/index.html'), 'utf8');
    assert.match(html, /19 800 personas/);
    assert.match(html, /220\/s/);
    assert.match(html, /sesiones reutilizadas/);
    assert.match(html, /<table>/);
    assert.match(html, /k6-capacidad-4replicas-OPTIMIZADO\.txt/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
