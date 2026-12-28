# ============================================================
# Backend Dockerfile — Node.js Express API
# ============================================================

FROM node:20-alpine

WORKDIR /app

# Copy package manifests first for efficient layer caching
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy application source
COPY . .

# Expose backend port
EXPOSE 8000

# Start server in dev mode with hot reload
CMD ["npm", "run", "dev"]
