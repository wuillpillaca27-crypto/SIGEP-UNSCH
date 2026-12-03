import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FUENTES, leerFuente } from '../fuentes.mjs';
import { renderMarkdown } from '../markdown.mjs';
import { renderPlantilla } from '../plantilla.mjs';

export const ruta = '/capacidad/';

export async function generar({ raiz, outputDir, repoUrl }) {
  const markdown = await leerFuente(raiz, FUENTES.capacidad);
  const contenido = renderMarkdown(markdown, { archivoFuente: FUENTES.capacidad, repoUrl });
  const capacidadDir = path.join(outputDir, 'capacidad');
  await mkdir(capacidadDir, { recursive: true });
  const html = renderPlantilla({ titulo: 'Capacidad', rutaPagina: ruta, contenido });
  await writeFile(path.join(capacidadDir, 'index.html'), html, 'utf8');
}
