import { spawnSync } from 'node:child_process';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';

function normalizarRemoto(remoto) {
  if (!remoto) return null;
  const ssh = remoto.match(/^(?:git@|ssh:\/\/git@)([^:]+)[:/]([^/]+\/[^/]+?)(?:\.git)?$/i);
  if (ssh) return `https://${ssh[1]}/${ssh[2].replace(/\.git$/i, '')}`;
  try {
    const url = new URL(remoto);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    return `${url.origin}${url.pathname.replace(/\.git$/i, '').replace(/\/$/, '')}`;
  } catch {
    return null;
  }
}

export function obtenerUrlRepositorio(raiz, entorno = process.env) {
  const server = entorno.GITHUB_SERVER_URL;
  const repository = entorno.GITHUB_REPOSITORY;
  if (server && repository) return `${server.replace(/\/$/, '')}/${repository.replace(/^\//, '').replace(/\.git$/i, '')}`;

  const resultado = spawnSync('git', ['config', '--get', 'remote.origin.url'], { cwd: raiz, encoding: 'utf8' });
  const url = resultado.status === 0 ? normalizarRemoto(resultado.stdout.trim()) : null;
  if (!url) throw new Error('No se pudo determinar el repositorio Git; configure GITHUB_SERVER_URL y GITHUB_REPOSITORY.');
  return url;
}

export function crearEnlaceRepositorio(repoUrl, rutaRepo, fragmento = '') {
  const segmentos = rutaRepo.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  return `${repoUrl.replace(/\/$/, '')}/blob/main/${segmentos}${fragmento}`;
}

function resolverEnlaceRelativo(href, archivoFuente, repoUrl) {
  if (!href || href.startsWith('#') || href.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(href)) return href;
  if (href.startsWith('/')) return crearEnlaceRepositorio(repoUrl, href.slice(1));

  const [rutaHref, ...fragmentos] = href.split('#');
  const rutaRepo = path.posix.normalize(path.posix.join(path.posix.dirname(archivoFuente), decodeURIComponent(rutaHref)));
  if (rutaRepo === '..' || rutaRepo.startsWith('../')) {
    throw new Error(`Enlace Markdown fuera del repositorio: ${href}`);
  }
  const fragmento = fragmentos.length ? `#${fragmentos.join('#')}` : '';
  return crearEnlaceRepositorio(repoUrl, rutaRepo, fragmento);
}

export function renderMarkdown(texto, { archivoFuente, repoUrl }) {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  md.use(anchor);

  const linkOpenOriginal = md.renderer.rules.link_open ?? ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet('href');
    if (href) token.attrSet('href', resolverEnlaceRelativo(href, archivoFuente, repoUrl));
    return linkOpenOriginal(tokens, idx, options, env, self);
  };

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet('src');
    if (src && !/^(?:https?:|data:|\/\/)/i.test(src)) {
      token.attrSet('src', resolverEnlaceRelativo(src, archivoFuente, repoUrl));
    }
    return self.renderToken(tokens, idx, options);
  };

  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (token.info.trim().toLowerCase() === 'mermaid') {
      return `<pre class="mermaid">${md.utils.escapeHtml(token.content)}</pre>\n`;
    }
    return self.renderToken(tokens, idx, options);
  };

  return md.render(texto);
}
