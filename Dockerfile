FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json ./
RUN npm install

COPY . .
RUN npm run build

# ---- Runtime ----
FROM node:20-alpine

WORKDIR /app

# Install gh CLI
RUN apk add --no-cache curl bash && \
    curl -fsSL https://github.com/cli/cli/releases/download/v2.50.0/gh_2.50.0_linux_amd64.tar.gz \
    | tar xz --strip-components=1 -C /usr/local

COPY package.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY server ./server

EXPOSE 9999

# SPEC_DIR is mounted at runtime: -v /path/to/specs:/specs
ENV SPEC_DIR=/specs
ENV PORT=9999

CMD ["node", "server/index.js"]
