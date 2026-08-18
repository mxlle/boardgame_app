ARG NODE_VERSION=16

FROM node:${NODE_VERSION} AS build

WORKDIR /app

# Install dependencies
COPY --parents */package*.json .
RUN npm --prefix ui ci
RUN npm --prefix api ci


# Build UI
FROM build AS build-ui
COPY --parents ui .
RUN cd ui && npm run build


# Build API
FROM build AS build-api
COPY --parents api ui/src ./
RUN cd api && npm run build


# Create runtime
FROM node:${NODE_VERSION}

WORKDIR /app
COPY --from=build-api /app/api/dist .
COPY --from=build-ui /app/ui/build public

ENV HOST=0.0.0.0
ENV PORT=9000
ENV STATIC_ROOT=public
EXPOSE 9000
CMD ["node", "main.js"]
