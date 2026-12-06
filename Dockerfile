FROM nginx:1.27-alpine

# Copy clean Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy static BackOffice site files
COPY index.html /usr/share/nginx/html/index.html
COPY assets /usr/share/nginx/html/assets

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
