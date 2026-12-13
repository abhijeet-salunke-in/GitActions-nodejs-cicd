
FROM node:22-alpine

WORKDIR /app

# Install available Alpine security updates
RUN apk upgrade --no-cache

# Application uses only built-in Node.js modules
COPY --chown=node:node server.js ./

# Run as non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
