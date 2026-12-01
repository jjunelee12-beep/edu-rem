FROM node:24-bookworm
ENV NODE_ENV=production TZ=Asia/Seoul PLAYWRIGHT_BROWSERS_PATH=/ms-playwright STUDIO_CLOUD=1
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi \
 && npx playwright install --with-deps chromium \
 && apt-get update && apt-get install -y --no-install-recommends fonts-noto-cjk gosu tini \
 && rm -rf /var/lib/apt/lists/*
COPY . .
RUN chmod 755 /app/docker-entrypoint.sh
ENTRYPOINT ["/usr/bin/tini", "--", "/app/docker-entrypoint.sh"]
CMD ["node", "src/cloud/server.js"]
