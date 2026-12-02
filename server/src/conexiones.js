// Presupuesto de conexiones de la API (spec 031): réplicas × procesos × pool de cada proceso
// no puede superar los clientes que admite PgBouncer. Un valor inválido impide arrancar.

function entero(env, nombre, predeterminado, minimo, maximo) {
  const valor = env[nombre];
  if (valor === undefined || valor === "") return predeterminado;
  const numero = Number(valor);
  if (!/^\d+$/.test(String(valor)) || numero < minimo || numero > maximo) {
    throw new Error(`${nombre} debe ser un entero entre ${minimo} y ${maximo}.`);
  }
  return numero;
}

function resolverConexiones(env = process.env) {
  const replicas = entero(env, "SIGEP_API_REPLICAS", 1, 1, 8);
  const procesos = entero(env, "SIGEP_API_PROCESOS", 1, 1, 4);
  const pool = entero(env, "SIGEP_DB_POOL", 10, 1, 50);
  const maximoClientes = entero(env, "SIGEP_PGBOUNCER_MAX_CLIENTES", null, 1, 10000);
  const total = replicas * procesos * pool;
  if (maximoClientes !== null && total > maximoClientes) {
    throw new Error(`${replicas} réplicas × ${procesos} procesos × ${pool} conexiones = ${total} supera ` +
      `SIGEP_PGBOUNCER_MAX_CLIENTES (${maximoClientes}). Reduce SIGEP_DB_POOL o aumenta el límite de PgBouncer.`);
  }
  return { replicas, procesos, pool, maximoClientes };
}

module.exports = { entero, resolverConexiones };
