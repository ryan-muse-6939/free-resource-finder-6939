FROM node:22-alpine
WORKDIR /app
COPY server.js index.html package.json ./
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=1m --timeout=10s CMD wget -qO- http://127.0.0.1:${PORT:-3000}/health || exit 1
CMD ["node","server.js"]
