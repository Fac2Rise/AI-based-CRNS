FROM node:20-alpine
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm install

# Copy source code
COPY . .

# Vite's default dev port
EXPOSE 5173

# Host flag (--host) is mandatory so Docker can expose the server externally
CMD ["npm", "run", "dev", "--", "--host"]