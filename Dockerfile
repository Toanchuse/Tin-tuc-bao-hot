FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY public ./public
EXPOSE 3080
CMD ["node", "server.mjs"]
