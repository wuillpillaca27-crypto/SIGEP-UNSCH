import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OBLIGATORIOS = [
  'index.html', 'api/index.html', 'capacidad/index.html',
  'assets/site.css', 'assets/mermaid.esm.min.mjs', 'assets/mermaid-LICENSE.txt',
  'assets/mermaid-init.js', 'assets/openapi.json', 'assets/swagger-ui-init.js',
  'assets/swagger-ui/swagger-ui-bundle.js', 'assets/swagger-ui/swagger-ui.css',
  'assets/swagger-ui/LICENSE', 'assets/swagger-ui/NOTICE', 'assets/swagger-ui/swagger-ui-bundle.js.LICENSE.txt',
];
const PERMITIDOS = /^(?:index\.html|api\/index\.html|capacidad\/index\.html|assets\/(?:site\.css|mermaid\.esm\.min\.mjs|mermaid-LICENSE\.txt|mermaid-init\.js|openapi\.json|swagger-ui-init\.js|swagger-ui\/(?:swagger-ui-bundle\.js|swagger-ui\.css|LICENSE|NOTICE|swagger-ui-bundle\.js\.LICENSE\.txt)))$/;
const PATRON_SECRETO = /(?:API[_-]?(?:TOKEN|KEY)|ACCESS[_-]?TOKEN|CLIENT[_-]?SECRET|PASSWORD|CONTRASE[NÃƒâ€˜]A)\s*[:=]\s*["']?(?!demo\b|example\b|<)[A-Za-z0-9_./+=-]{8,}/i;

async function listar(raiz, relativo = '') {
  const base = path.join(raiz, relativo);
  const resultados = [];
  for (const entrada of await readdir(base, { withFileTypes: true })) {
    const ruta = path.posix.join(relativo.replaceAll('\\', '/'), entrada.name);
    if (entrada.isDirectory()) resultados.push(...await listar(raiz, ruta));
    else if (entrada.isFile()) resultados.push(ruta);
    else throw new Error(`Entrada no permitida en el artefacto: ${ruta}`);
  }
  return resultados;
}

export async function verificarSitio(raiz) {
  const raizAbsoluta = path.resolve(raiz);
  if (!(await stat(raizAbsoluta)).isDirectory()) throw new Error('La salida del sitio debe ser un directorio.');
  const archivos = (await listar(raizAbsoluta)).sort();
  const extras = archivos.filter((archivo) => !PERMITIDOS.test(archivo));
  if (extras.length) throw new Error(`Archivo no permitido en el artefacto: ${extras.join(', ')}`);
  const faltantes = OBLIGATORIOS.filter((archivo) => !archivos.includes(archivo));
  if (faltantes.length) throw new Error(`Faltan archivos del portal: ${faltantes.join(', ')}`);

  const leer = async (archivo) => readFile(path.join(raizAbsoluta, archivo), 'utf8');
  const [inicio, api, capacidad, config, json] = await Promise.all([
    leer('index.html'), leer('api/index.html'), leer('capacidad/index.html'),
    leer('assets/swagger-ui-init.js'), leer('assets/openapi.json'),
  ]);
  for (const archivo of ['index.html', 'api/index.html', 'capacidad/index.html', 'assets/openapi.json', 'assets/swagger-ui-init.js']) {
    if (PATRON_SECRETO.test(await leer(archivo))) throw new Error(`Posible secreto o credencial en ${archivo}.`);
  }
  for (const [nombre, html] of [['Inicio', inicio], ['API', api], ['Capacidad', capacidad]]) {
    if (!/<html\b[^>]*lang="es"/i.test(html)) throw new Error(`${nombre} no declara idioma espaÃƒÂ±ol.`);
    if (/<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["']https?:\/\//i.test(html)) throw new Error(`${nombre} contiene un recurso remoto/externo.`);
  }
  const rutas = [
    ["Inicio", inicio, /href="api\//, /href="capacidad\//],
    ["API", api, /href="\.\.\//, /href="\.\.\/capacidad\//],
    ["Capacidad", capacidad, /href="\.\.\//, /href="\.\.\/api\//],
  ];
  for (const [nombre, html, ...enlaces] of rutas) {
    if (enlaces.some((patron) => !patron.test(html))) throw new Error(`${nombre} no contiene la navegaciÃƒÂ³n completa.`);
  }
  if (!/class="mermaid"/.test(inicio) || !/assets\/mermaid-init\.js/.test(inicio)) throw new Error('Inicio debe incluir Mermaid local.');
  if (!/swagger-ui/.test(api) || !/swagger-ui-bundle\.js/.test(api) || !/\.\.\/assets\/openapi\.json/.test(config)) throw new Error('La pÃƒÂ¡gina API no carga Swagger UI y OpenAPI locales.');
  if (!/supportedSubmitMethods\s*:\s*\[\s*\]/.test(config) || !/validatorUrl\s*:\s*null/.test(config)) throw new Error('Swagger UI debe deshabilitar ejecuciÃƒÂ³n y validadores remotos.');
  if (/request\.url|url\s*:\s*["']https?:/i.test(config) && !/requestInterceptor/.test(config)) throw new Error('Swagger UI puede acceder a un servidor externo.');
  const openapi = JSON.parse(json);
  if (!openapi.openapi || !openapi.info || !openapi.paths || Object.hasOwn(openapi, 'servers')) throw new Error('OpenAPI debe conservar su contrato y omitir servers.');

  return { archivos: archivos.length, rutas: 3 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = process.argv[2] ?? process.env.PAGES_OUTPUT_DIR;
  if (!raiz) {
    process.stderr.write('Uso: node scripts/verificar-sitio.mjs <directorio-estatico>\n');
    process.exitCode = 2;
  } else {
    verificarSitio(raiz).then(({ archivos, rutas }) => process.stdout.write(`Portal vÃƒÂ¡lido: ${rutas} rutas, ${archivos} archivos permitidos.\n`))
      .catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
  }
}
