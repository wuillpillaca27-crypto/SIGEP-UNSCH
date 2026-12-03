const PAGINAS = Object.freeze([
  { ruta: '/', etiqueta: 'Inicio' },
  { ruta: '/api/', etiqueta: 'API' },
  { ruta: '/capacidad/', etiqueta: 'Capacidad' },
]);

function escaparAtributo(valor) {
  return String(valor).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function prefijoPara(rutaPagina) {
  return rutaPagina === '/' ? '' : '../';
}

export function renderPlantilla({ titulo, rutaPagina, contenido, estilos = [], scripts = [] }) {
  const prefijo = prefijoPara(rutaPagina);
  const enlaces = PAGINAS.map(({ ruta, etiqueta }) => {
    const href = ruta === '/' ? prefijo || './' : `${prefijo}${ruta.slice(1)}`;
    const actual = ruta === rutaPagina ? ' aria-current="page"' : '';
    return `<a href="${href}"${actual}>${etiqueta}</a>`;
  }).join('\n        ');
  const hojas = [`${prefijo}assets/site.css`, ...estilos].map((url) =>
    `<link rel="stylesheet" href="${escaparAtributo(url)}">`).join('\n  ');
  const scriptsHtml = scripts.map(({ src, type = 'module', defer = true }) =>
    `<script src="${escaparAtributo(src)}" type="${escaparAtributo(type)}"${defer ? ' defer' : ''}></script>`).join('\n  ');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escaparAtributo(titulo)} · SIGEP-UNSCH</title>
  ${hojas}
</head>
<body>
  <a class="salto-contenido" href="#contenido-principal">Saltar al contenido</a>
  <header class="cabecera">
    <a class="marca" href="${prefijo || './'}" aria-label="SIGEP-UNSCH, inicio">
      <span class="marca-sigla">SIGEP-UNSCH</span>
      <span class="marca-institucion">Universidad Nacional de San Cristóbal de Huamanga</span>
    </a>
    <nav aria-label="Navegación principal">
      ${enlaces}
    </nav>
  </header>
  <main id="contenido-principal" class="contenido">
${contenido}
  </main>
  <footer class="pie">Documentación pública · SIGEP-UNSCH</footer>
  ${scriptsHtml}
</body>
</html>
`;
}
