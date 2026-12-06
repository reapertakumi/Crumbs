# syntax=docker/dockerfile:1

# ---- build ----
# Runs on the build machine's own CPU and cross-compiles for the target
# (Crumbs is pure Go, no CGO), so building the arm64 image for the Pi on
# GitHub's x86 runners is fast and needs no emulation.
FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS build
ARG TARGETOS TARGETARCH TARGETVARIANT
RUN apk add --no-cache ca-certificates
WORKDIR /src
COPY . .
# go mod tidy writes go.sum if it is missing; the caches make rebuilds fast.
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go mod tidy && \
    GOARM="${TARGETVARIANT#v}" CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/crumbs .

# ---- run: the binary, CA certificates and Chromium for page screenshots ----
# Chromium is only used for the "Screenshot" page-copy setting. Where Alpine
# has no Chromium for a CPU, the image still builds and screenshots fall back
# to saving the full page.
FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata &&     (apk add --no-cache chromium font-noto font-noto-emoji || echo "no Chromium for this platform: screenshots off")
COPY --from=build /out/crumbs /crumbs
ENV DATA_DIR=/data \
    ADDR=:9099 \
    HTTPS_ADDR=:9443
EXPOSE 9099 9443
VOLUME /data
ENTRYPOINT ["/crumbs"]
