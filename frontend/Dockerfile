# FRONTEND: builds the React app and serves it. Everything it needs is in this one file.
# Build:  docker build -t sokoni-frontend --build-arg VITE_API_URL=http://localhost:8000/api ./frontend
# Run:    docker run -p 3000:3000 sokoni-frontend         (see dockernotes.md)

FROM node:22-alpine
WORKDIR /app

# Install the libraries first (Docker re-uses this step until package.json changes).
# "serve" is a tiny web server for static files.
COPY package.json package-lock.json ./
RUN npm ci && npm install --global serve

# Copy ONLY the source files (never node_modules or .env).
COPY index.html vite.config.js ./
COPY public public
COPY src src

# Vite writes the API address INTO the JavaScript while building,
# so it must be given at BUILD time, not when the container starts.
ARG VITE_API_URL=http://127.0.0.1:8000/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# THE PORT: change it by setting the PORT variable (docker run -e PORT=5000 ...).
# Railway sets PORT for you. "-s" sends unknown addresses to index.html, which React needs.
ENV PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "serve -s dist -l tcp://0.0.0.0:${PORT}"]
