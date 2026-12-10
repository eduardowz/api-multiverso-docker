FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# Primero las dependencias para aprovechar la caché de capas
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

# No ejecutar como root
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-3000}/auth/proveedores || exit 1

CMD ["node", "src/app.js"]
