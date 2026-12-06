import { randomUUID } from 'node:crypto';
import { Kafka, type Producer, logLevel } from 'kafkajs';
import { env } from '../env';

export const KAFKA_TOPICS = {
  VENTA_REGISTRADA: 'venta.registrada',
  STOCK_INGRESADO: 'stock.ingresado',
  STOCK_AJUSTADO: 'stock.ajustado',
  STOCK_BAJO: 'stock.bajo',
  PRECIO_ACTUALIZADO: 'precio.actualizado',
  GASTO_REGISTRADO: 'gasto.registrado',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export interface DomainEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  timestamp: string;
  idOrganizacion: number;
  idSucursal: number;
  payload: T;
}

export const kafka = new Kafka({
  clientId: 'petshop-api',
  brokers: env.KAFKA_BROKERS.split(',').map((b) => b.trim()),
  logLevel: logLevel.WARN,
});

let producer: Producer | null = null;
let producerReady = false;

export async function connectKafkaProducer(): Promise<void> {
  if (!env.KAFKA_ENABLED || producerReady) return;
  producer = kafka.producer();
  await producer.connect();
  producerReady = true;
}

export async function disconnectKafkaProducer(): Promise<void> {
  if (!producer) return;
  const current = producer;
  producer = null;
  producerReady = false;
  await current.disconnect();
}

/**
 * Publica un evento de dominio particionado por idSucursal tras confirmar la transacción ACID en MySQL.
 * shortcut: direct publish after commit can drop an event if broker is down, upgrade to outbox table before production
 */
export async function publishDomainEvent<T extends Record<string, unknown>>(params: {
  topic: KafkaTopic;
  idOrganizacion: number;
  idSucursal: number;
  payload: T;
}): Promise<DomainEventEnvelope<T> | null> {
  const envelope: DomainEventEnvelope<T> = {
    eventId: randomUUID(),
    timestamp: new Date().toISOString(),
    idOrganizacion: params.idOrganizacion,
    idSucursal: params.idSucursal,
    payload: params.payload,
  };

  if (!env.KAFKA_ENABLED || !producer || !producerReady) {
    return null;
  }

  try {
    await producer.send({
      topic: params.topic,
      messages: [
        {
          key: String(params.idSucursal),
          value: JSON.stringify(envelope),
        },
      ],
    });
    return envelope;
  } catch (err) {
    console.error(`Error publicando evento Kafka en topic "${params.topic}":`, err);
    return null;
  }
}
