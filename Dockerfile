FROM node:20-bookworm-slim

# ffmpeg dibutuhkan fitur stiker/video; git & build tools untuk paket native
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg git python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund --legacy-peer-deps

COPY . .

ENV NODE_ENV=production \
    WEB_HOST=0.0.0.0 \
    SESSION_DIR=/app/data/connection \
    SESSIONS_DIR=/app/data/sessions
RUN mkdir -p /app/data

EXPOSE 3000
CMD ["node", "index.js"]
