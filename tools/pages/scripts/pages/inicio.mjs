import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FUENTES, leerFuente } from '../fuentes.mjs';
import { renderMarkdown } from '../markdown.mjs';
import { renderPlantilla } from '../plantilla.mjs';

export const ruta = '/';

export async function generar({ raiz, outputDir, repoUrl }) {
  const markdown = await leerFuente(raiz, FUENTES.inicio);
  const contenido = renderMarkdown(markdown, { archivoFuente: FUENTES.inicio, repoUrl });
  const assetsDir = path.join(outputDir, 'assets');
  await mkdir(assetsDir, { recursive: true });

  const raizPaquete = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules');
  await copyFile(
    path.join(raizPaquete, 'mermaid/dist/mermaid.esm.min.mjs'),
    path.join(assetsDir, 'mermaid.esm.min.mjs'),
  );
  await copyFile(path.join(raizPaquete, 'mermaid/LICENSE'), path.join(assetsDir, 'mermaid-LICENSE.txt'));
  await writeFile(path.join(assetsDir, 'mermaid-init.js'), `import mermaid from './mermaid.esm.min.mjs';
mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
await mermaid.run({ querySelector: '.mermaid' });
`, 'utf8');

  const html = renderPlantilla({
    titulo: 'Documentación técnica integral',
    rutaPagina: ruta,
    contenido,
    scripts: [{ src: 'assets/mermaid-init.js', type: 'module', defer: false }],
  });
  await writeFile(path.join(outputDir, 'index.html'), html, 'utf8');
}
