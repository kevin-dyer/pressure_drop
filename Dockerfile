FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# .dockerignore limits this to the storefront files.
COPY . .

USER node
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
