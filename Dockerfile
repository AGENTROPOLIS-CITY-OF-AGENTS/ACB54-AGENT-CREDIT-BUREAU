# ACB54 Agent Credit Bureau. No dependencies beyond Node itself.
FROM node:22-alpine
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY public ./public
COPY samples ./samples
COPY scripts ./scripts
COPY bin ./bin
ENV PORT=8054 ACB54_DATA_DIR=/app/data NODE_ENV=production
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 8054
# Seed the fictional demo population once, then serve.
CMD ["sh", "-c", "[ -f /app/data/state.json ] || node scripts/seed.js; node server.js"]
