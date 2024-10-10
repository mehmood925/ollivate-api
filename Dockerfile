FROM node:16 as build
WORKDIR /app
COPY ./package*.json ./
RUN npm install
COPY . .
RUN npm run migrate
RUN npm run seed
EXPOSE 3000
CMD ["npm", "run", "dev"]
