import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPlantilla } from '../../tools/pages/scripts/plantilla.mjs';

test('la plantilla muestra navegación española compartida y estructura semántica', () => {
  const html = renderPlantilla({ titulo: 'Inicio', rutaPagina: '/', contenido: '<main><h1>Inicio</h1></main>' });
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<nav aria-label="Navegación principal">/);
  assert.match(html, />Inicio<\/a>/);
  assert.match(html, /href="api\/"/);
  assert.match(html, /href="capacidad\/"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /<main id="contenido-principal" class="contenido">/);
});

test('la plantilla usa rutas relativas y permite navegación por teclado', () => {
  const html = renderPlantilla({ titulo: 'API', rutaPagina: '/api/', contenido: '<h1>API</h1>' });
  assert.match(html, /href="\.\.\/"/);
  assert.match(html, /href="\.\.\/capacidad\/"/);
  assert.match(html, /href="\.\.\/assets\/site\.css"/);
  assert.match(html, /<a\s+[^>]*href=/);
  assert.match(html, /SIGEP-UNSCH/);
});
