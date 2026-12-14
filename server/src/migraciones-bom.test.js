const fs = require('node:fs');
const path = require('node:path');

// PostgreSQL rechaza una migración que empieza con BOM (error de sintaxis cerca de U+FEFF)
// y deja a Prisma con la migración a medias en el despliegue.
const CARPETA = path.join(__dirname, '..', 'prisma', 'migrations');
const tieneBom = (contenido) => contenido.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]));

const migraciones = fs
  .readdirSync(CARPETA, { withFileTypes: true })
  .filter((entrada) => entrada.isDirectory())
  .map((entrada) => entrada.name);

describe('codificación de las migraciones', () => {
  test('el detector reconoce un archivo con BOM', () => {
    expect(tieneBom(Buffer.from('﻿SELECT 1;', 'utf8'))).toBe(true);
    expect(tieneBom(Buffer.from('SELECT 1;', 'utf8'))).toBe(false);
  });

  test('hay migraciones que revisar', () => {
    expect(migraciones).toContain('20261205120000_catalogo_tramites');
  });

  test.each(migraciones)('%s no empieza con BOM', (nombre) => {
    expect(tieneBom(fs.readFileSync(path.join(CARPETA, nombre, 'migration.sql')))).toBe(false);
  });
});
