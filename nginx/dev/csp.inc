# Content-Security-Policy for development only: docker-compose.dev.yml mounts it
# over conf.d/csp.inc. It is not copied into the image.
# Same policy as conf.d/csp.inc plus what the Vite dev server needs:
#   script-src  hash of the inline script (React Refresh preamble) that
#               @vitejs/plugin-react adds to index.html. If it changes, the page
#               goes blank: see "Development CSP" in nginx/README.md.
#               Never use 'unsafe-inline' here.
#   worker-src  Vite waits for a lost dev server in a worker created from a blob.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'sha256-Z2/iFzh9VMlVkEOar1f/oSHWwQk3ve1qk/C2WdsC4Xk='; worker-src 'self' blob:; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'" always;
