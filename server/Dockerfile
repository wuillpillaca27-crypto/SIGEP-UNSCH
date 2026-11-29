# Imagen de la API SIGEP. Sin secretos: todo se inyecta por variables de entorno al ejecutar.
FROM node:24-alpine AS construccion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Prisma solo necesita una URL con forma válida para generar el cliente; no se conecta a ninguna base.
RUN DATABASE_URL=postgresql://construccion:construccion@localhost:5432/construccion npm run db:generate \
 && npm prune --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8000
WORKDIR /app
COPY --from=construccion --chown=node:node /app /app
USER node
EXPOSE 8000
CMD ["node", "src/index.js"]
