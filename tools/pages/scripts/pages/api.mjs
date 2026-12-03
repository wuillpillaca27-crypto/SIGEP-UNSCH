import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerOpenApi } from '../fuentes.mjs';
import { renderPlantilla } from '../plantilla.mjs';

export const ruta = '/api/';

export async function generar({ raiz, outputDir }) {
  const apiDir = path.join(outputDir, 'api');
  const assetsDir = path.join(outputDir, 'assets');
  const swaggerDir = path.join(assetsDir, 'swagger-ui');
  await Promise.all([
    mkdir(apiDir, { recursive: true }),
    mkdir(swaggerDir, { recursive: true }),
  ]);

  const fuente = await leerOpenApi(raiz);
  const publico = structuredClone(fuente);
  delete publico.servers;
  await writeFile(path.join(assetsDir, 'openapi.json'), `${JSON.stringify(publico, null, 2)}\n`, 'utf8');

  const raizPaquete = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules/swagger-ui-dist');
  for (const nombre of ['swagger-ui-bundle.js', 'swagger-ui.css', 'LICENSE', 'NOTICE', 'swagger-ui-bundle.js.LICENSE.txt']) {
    await copyFile(path.join(raizPaquete, nombre), path.join(swaggerDir, nombre));
  }
  await writeFile(path.join(assetsDir, 'swagger-ui-init.js'), `window.addEventListener('DOMContentLoaded', () => {
  window.ui = SwaggerUIBundle({
    url: '../assets/openapi.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    layout: 'BaseLayout',
    presets: [SwaggerUIBundle.presets.apis],
    supportedSubmitMethods: [],
    validatorUrl: null,
    requestInterceptor: (request) => {
      const destino = new URL(request.url, window.location.href);
      if (destino.origin !== window.location.origin) {
        throw new Error('La referencia pública solo puede leer archivos del mismo sitio.');
      }
      return request;
    },
  });
});
`, 'utf8');

  const html = renderPlantilla({
    titulo: 'API',
    rutaPagina: ruta,
    contenido: '<h1>Referencia de la API</h1><p>Contrato OpenAPI de consulta. Las operaciones se muestran sin conexión a servidores.</p><div id="swagger-ui" aria-label="Contrato OpenAPI"></div>',
    estilos: ['../assets/swagger-ui/swagger-ui.css'],
    scripts: [
      { src: '../assets/swagger-ui/swagger-ui-bundle.js', type: 'text/javascript' },
      { src: '../assets/swagger-ui-init.js', type: 'text/javascript' },
    ],
  });
  await writeFile(path.join(apiDir, 'index.html'), html, 'utf8');
}
