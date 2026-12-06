import { app } from './app';
import { env } from './env';
import { startAlertasConsumer, stopAlertasConsumer } from './kafka/consumer';
import { connectKafkaProducer, disconnectKafkaProducer } from './kafka/producer';
import { prisma } from './prisma';

async function start() {
  if (env.KAFKA_ENABLED) {
    try {
      await connectKafkaProducer();
      await startAlertasConsumer();
      console.log(`Kafka conectado (${env.KAFKA_BROKERS})`);
    } catch (err) {
      console.error('No se pudo iniciar Kafka al arranque (API continuará en modo degradado):', err);
    }
  }

  const server = app.listen(env.PORT, () => {
    console.log(`API PetShop escuchando en http://localhost:${env.PORT}/api/v1`);
  });

  async function shutdown(signal: string) {
    console.log(`Recibida señal ${signal}. Cerrando servidor...`);
    server.close(async () => {
      await stopAlertasConsumer().catch(() => {});
      await disconnectKafkaProducer().catch(() => {});
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void start();
