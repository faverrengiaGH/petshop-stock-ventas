import { app } from './app';
import { env } from './env';
import { prisma } from './prisma';

const server = app.listen(env.PORT, () => {
  console.log(`API PetShop escuchando en http://localhost:${env.PORT}/api/v1`);
});

async function shutdown(signal: string) {
  console.log(`Recibida señal ${signal}. Cerrando servidor...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
