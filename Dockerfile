FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund
COPY mobile/ ./
RUN CI=1 ./node_modules/.bin/expo export --platform web

FROM golang:1.25.5-alpine AS backend
WORKDIR /app
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -o /subly ./cmd/api

FROM alpine:3.23
RUN apk add --no-cache ca-certificates
COPY --from=backend /subly /usr/local/bin/subly
COPY --from=web /app/dist /app/web
ENV PORT=8080 SUBLY_WEB_DIR=/app/web SUBLY_MIGRATE=1
EXPOSE 8080
USER 65534:65534
CMD ["subly"]
