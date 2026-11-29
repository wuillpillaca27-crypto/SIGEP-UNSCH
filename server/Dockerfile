# Imagen de la API SIGEP. Sin secretos: todo se inyecta por variables de entorno al ejecutar.
# Etapa "construccion": dependencias completas (incluye la CLI de Prisma); la usa el servicio de migraciones.
FROM node:24-alpine AS construccion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Prisma solo necesita una URL con forma válida para generar el cliente; no se conecta a ninguna base.
RUN DATABASE_URL=postgresql://construccion:construccion@localhost:5432/construccion npm run db:generate

FROM construccion AS dependencias-produccion
RUN npm prune --omit=dev

# Imagen final de la API: solo dependencias de ejecución y usuario sin privilegios.
FROM node:24-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8000
WORKDIR /app
COPY --from=dependencias-produccion --chown=node:node /app /app
RUN mkdir -p /app/uploads/documentos && chown -R node:node /app/uploads
USER node
EXPOSE 8000
CMD ["node", "src/index.js"]
