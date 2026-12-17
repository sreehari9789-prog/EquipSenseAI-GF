FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/knowledge/documents ./dist/knowledge/documents
COPY --from=builder /app/src/knowledge/documents ./src/knowledge/documents
EXPOSE 5000
CMD ["node", "dist/index.js"]
