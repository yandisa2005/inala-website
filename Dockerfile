# Stage 1: build the React app
FROM node:22-slim AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm install
COPY client/ ./
RUN npm run build

# Stage 2: Node server that also serves the built React files
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY server/ ./
COPY --from=client /client/dist /app/client/dist
USER node
EXPOSE 8080
CMD ["node", "server.js"]
