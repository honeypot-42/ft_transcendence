# Content-Security-Policy, included by sentinel.conf.
# Strict by default: this file is the one baked into the image. Only
# docker-compose.dev.yml replaces it, with nginx/dev/csp.inc.
add_header Content-Security-Policy "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'" always;
