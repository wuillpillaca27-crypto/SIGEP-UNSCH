import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { verificarSitio } from '../../tools/pages/scripts/verificar-sitio.mjs';

async function crearArtefactoValido(root) {
  await mkdir(path.join(root, 'api'), { recursive: true });
  await mkdir(path.join(root, 'capacidad'), { recursive: true });
  await mkdir(path.join(root, 'assets/swagger-ui'), { recursive: true });
  await writeFile(path.join(root, 'index.html'), '<html lang="es"><nav><a href="api/">API</a><a href="capacidad/">Capacidad</a></nav><main>Inicio</main><pre class="mermaid"></pre><script src="assets/mermaid-init.js"></script></html>');
  await writeFile(path.join(root, 'api/index.html'), '<html lang="es"><nav><a href="../">Inicio</a><a href="../capacidad/">Capacidad</a></nav><div id="swagger-ui"></div><script src="../assets/swagger-ui/swagger-ui-bundle.js"></script></html>');
  await writeFile(path.join(root, 'capacidad/index.html'), '<html lang="es"><nav><a href="../">Inicio</a><a href="../api/">API</a></nav><main>Capacidad</main></html>');
  await writeFile(path.join(root, 'assets/openapi.json'), JSON.stringify({ openapi: '3.0.3', info: {}, paths: {}, components: {} }));
  await writeFile(path.join(root, 'assets/site.css'), 'body{}');
  await writeFile(path.join(root, 'assets/mermaid.esm.min.mjs'), 'export default {};');
  await writeFile(path.join(root, 'assets/mermaid-LICENSE.txt'), 'MIT');
  await writeFile(path.join(root, 'assets/mermaid-init.js'), '');
  await writeFile(path.join(root, 'assets/swagger-ui-init.js'), 'supportedSubmitMethods: [], validatorUrl: null, url: "../assets/openapi.json", requestInterceptor: () => {};');
  for (const file of ['swagger-ui-bundle.js', 'swagger-ui.css', 'LICENSE', 'NOTICE', 'swagger-ui-bundle.js.LICENSE.txt']) {
    await writeFile(path.join(root, 'assets/swagger-ui', file), 'local asset');
  }
}

test('el verificador acepta solo el portal estatico permitido', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-verifier-'));
  try {
    await crearArtefactoValido(temp);
    await assert.doesNotReject(verificarSitio(temp));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('el verificador rechaza archivos .env y un OpenAPI con servidores', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-verifier-'));
  try {
    await crearArtefactoValido(temp);
    await writeFile(path.join(temp, '.env'), 'TOKEN=demo');
    await assert.rejects(verificarSitio(temp), /archivo no permitido|\.env/i);
    await rm(path.join(temp, '.env'));
    await writeFile(path.join(temp, 'assets/openapi.json'), JSON.stringify({ openapi: '3.0.3', info: {}, paths: {}, servers: [{ url: 'https://api.example.test' }] }));
    await assert.rejects(verificarSitio(temp), /servers/i);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('el verificador rechaza recursos remotos en la UI y contenido con secretos', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'sigep-pages-verifier-'));
  try {
    await crearArtefactoValido(temp);
    await writeFile(path.join(temp, 'api/index.html'), '<html lang="es"><nav><a href="../">Inicio</a><a href="../capacidad/">Capacidad</a></nav><script src="https://cdn.example.test/swagger.js"></script></html>');
    await assert.rejects(verificarSitio(temp), /recurso remoto|externo/i);
    await writeFile(path.join(temp, 'api/index.html'), '<html lang="es"><nav><a href="../">Inicio</a><a href="../capacidad/">Capacidad</a></nav><div id="swagger-ui"></div><script src="../assets/swagger-ui/swagger-ui-bundle.js"></script></html>');
    await writeFile(path.join(temp, 'index.html'), '<html lang="es"><nav><a href="api/">API</a><a href="capacidad/">Capacidad</a></nav><main>API_TOKEN=supersecretvalue</main></html>');
    await assert.rejects(verificarSitio(temp), /secreto|credencial/i);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
