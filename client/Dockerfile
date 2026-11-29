# Imagen del portal SIGEP (Next.js en modo autónomo). Sin secretos.
FROM node:24-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencias AS construccion
COPY . .
# La URL interna de la API queda fija en las reglas de reescritura de Next.js al construir.
ARG SIGEP_API_URL=http://api:8000/api
ENV SIGEP_API_URL=${SIGEP_API_URL} SIGEP_SALIDA_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p public && npm run build

FROM node:24-alpine
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=construccion --chown=node:node /app/.next/standalone ./
COPY --from=construccion --chown=node:node /app/.next/static ./.next/static
COPY --from=construccion --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
