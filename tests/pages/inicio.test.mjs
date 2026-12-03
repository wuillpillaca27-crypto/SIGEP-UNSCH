import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../../tools/pages/scripts/fuentes.mjs';
import { generar } from '../../tools/pages/scripts/pages/inicio.mjs';

test('Inicio renderiza el README, anchors, enlaces al repositorio y Mermaid local', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-inicio-'));
  const outputDir = path.join(temp, 'site');
  try {
    await generar({ raiz: ROOT, outputDir, repoUrl: 'https://github.com/organizacion/SIGEP-UNSCH' });
    const html = await readFile(path.join(outputDir, 'index.html'), 'utf8');
    assert.match(html, /Documentación técnica completa/);
    assert.match(html, /id="[^"]*introducci[^\"]*"/i);
    assert.match(html, /class="mermaid"/);
    assert.match(html, /href="https:\/\/github\.com\/organizacion\/SIGEP-UNSCH\/blob\/main\/specs\/033-documentacion-integral\/spec\.md"/);
    assert.match(html, /assets\/mermaid-init\.js/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:/i);
    assert.ok((html.match(/<h2\b/g) ?? []).length >= 17);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
