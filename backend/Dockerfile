FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev
# onnxruntime-node ships binaries for every OS and CPU; keep only this image's.
RUN arch=$(node -p process.arch) && cd node_modules/onnxruntime-node/bin/napi-v6 \
  && find . -mindepth 1 -maxdepth 1 ! -name linux -exec rm -rf {} + \
  && find linux -mindepth 1 -maxdepth 1 ! -name "$arch" -exec rm -rf {} +
# Bake the embedding model into the image so indexing and search never need the network.
RUN node dist/scripts/download-model.js

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=4000 MODEL_CACHE_DIR=/app/.cache/models
WORKDIR /app
COPY package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/.cache ./.cache
COPY demo-documents ./demo-documents
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=180s \
  CMD node -e "fetch('http://localhost:4000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["sh", "-c", "node dist/scripts/db.js migrate up && exec node dist/app.js"]
