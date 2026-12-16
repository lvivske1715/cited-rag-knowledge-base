FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 STANDALONE_BUILD=true
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Both are read at build time: rewrites and NEXT_PUBLIC_* values are baked into the bundle.
ARG BACKEND_URL=http://api:4000
ARG NEXT_PUBLIC_DEMO_PASSWORD=demo-password
ENV BACKEND_URL=$BACKEND_URL NEXT_PUBLIC_DEMO_PASSWORD=$NEXT_PUBLIC_DEMO_PASSWORD
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
