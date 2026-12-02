// Estado efímero (intentos de login, envíos de orientación y sesiones revocadas).
// Con REDIS_URL se comparte entre instancias de la API; sin Redis, o si Redis falla, se usa memoria del proceso.

function crearMemoria({ maximoClaves = 4096 } = {}) {
  const intentos = new Map();
  const revocadas = new Map();
  // Devuelve el número de evento dentro de la ventana, o null si no hay espacio para registrar la clave.
  async function contar(espacio, valor, ventanaMs) {
    const clave = `${espacio}:${valor}`;
    const ahora = Date.now();
    const previo = intentos.get(clave);
    if (!previo && intentos.size >= maximoClaves) {
      for (const [ip, registro] of intentos) if (registro.vence <= ahora) intentos.delete(ip);
      if (intentos.size >= maximoClaves) return null;
    }
    const intento = previo?.vence > ahora ? previo : { veces: 0, vence: ahora + ventanaMs };
    intento.veces += 1;
    intentos.set(clave, intento);
    return intento.veces;
  }
  return {
    tipo: "memoria",
    cliente: null,
    contar,
    registrarIntento: (clave, ventanaMs) => contar("login", clave, ventanaMs),
    async revocar(jti, venceSegundos) {
      const ahora = Date.now() / 1000;
      for (const [id, vence] of revocadas) if (vence <= ahora) revocadas.delete(id);
      revocadas.set(jti, venceSegundos);
    },
    async estaRevocada(jti) {
      const vence = revocadas.get(jti);
      return vence !== undefined && vence > Date.now() / 1000;
    },
    async cerrar() {},
  };
}

function crearRedis(cliente, { prefijo = "sigep:", respaldo = crearMemoria(), avisar = console.warn } = {}) {
  let avisado = false;
  async function intentar(operacion, alternativa) {
    try {
      if (!cliente.isReady) throw new Error("Redis no está listo");
      return await operacion();
    } catch (error) {
      if (!avisado) {
        avisado = true;
        avisar(JSON.stringify({ nivel: "warn", evento: "redis_no_disponible", detalle: error.message, respaldo: "memoria" }));
      }
      return alternativa();
    }
  }
  cliente.on?.("ready", () => { avisado = false; });
  // Contador con ventana fija desde el primer evento, compartido por todas las réplicas y procesos.
  const contar = (espacio, clave, ventanaMs) => intentar(async () => {
    const llave = `${prefijo}${espacio}:${clave}`;
    const veces = await cliente.incr(llave);
    if (veces === 1) await cliente.pExpire(llave, ventanaMs);
    return veces;
  }, () => respaldo.contar(espacio, clave, ventanaMs));
  return {
    tipo: "redis",
    cliente,
    contar,
    registrarIntento: (clave, ventanaMs) => contar("login", clave, ventanaMs),
    revocar: (jti, venceSegundos) => intentar(async () => {
      const segundos = Math.max(1, Math.ceil(venceSegundos - Date.now() / 1000));
      await cliente.set(`${prefijo}revocada:${jti}`, "1", { EX: segundos });
    }, () => respaldo.revocar(jti, venceSegundos)),
    estaRevocada: (jti) => intentar(
      async () => (await cliente.exists(`${prefijo}revocada:${jti}`)) === 1,
      () => respaldo.estaRevocada(jti)),
    async cerrar() { try { await (cliente.close ? cliente.close() : cliente.quit()); } catch { /* ya cerrado */ } },
  };
}

function crearAlmacen({ url = process.env.REDIS_URL, cliente } = {}) {
  if (cliente) return crearRedis(cliente);
  if (!url) return crearMemoria();
  if (!/^rediss?:\/\//.test(url)) throw new Error("REDIS_URL debe usar redis:// o rediss://.");
  const { createClient } = require("redis");
  // Sin cola offline: si Redis cae, los comandos fallan al instante y se usa la memoria.
  const nuevo = createClient({ url, disableOfflineQueue: true });
  nuevo.on("error", () => { /* se informa una vez desde intentar() */ });
  nuevo.connect().catch(() => { /* reintenta solo; mientras tanto se usa memoria */ });
  return crearRedis(nuevo);
}

module.exports = { crearAlmacen, crearMemoria, crearRedis };
