FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY game.js server.js ./
COPY public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --start-interval=1s \
    CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:8080/"]
CMD ["node", "server.js"]
