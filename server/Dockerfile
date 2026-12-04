FROM node:22-alpine

RUN apk add --no-cache postgresql16-client

WORKDIR /app

COPY package*.json ./

RUN npm install --production

COPY . .

RUN mkdir -p uploads

EXPOSE 3000

CMD ["npm", "start"]