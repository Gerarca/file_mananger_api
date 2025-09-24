FROM node:18-alpine

WORKDIR /usr/src/app

# Copiar package.json y package-lock.json
COPY package*.json ./

# Instalar TODAS las dependencias (incluyendo devDependencies)
RUN npm ci

# Copiar el código de la aplicación
COPY . .

# Compilar la aplicación
RUN npm run build

# Instalar solo producción para la imagen final (optimización)
RUN npm ci --only=production && npm cache clean --force

# Exponer el puerto
EXPOSE 3000

# Comando para ejecutar la aplicación
CMD ["node", "dist/main"]