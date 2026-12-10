import type { Consumer } from 'kafkajs';
import { env } from '../env';
import { getArgentinaPeriodo } from '../lib/dates';
import { aggregatePeriodo, emptyMetrics, summarizeBranchMetrics } from '../lib/rentabilidad';
import { prisma } from '../prisma';
import {
  type DomainEventEnvelope,
  KAFKA_TOPICS,
  type KafkaTopic,
  kafka,
  publishDomainEvent,
} from './producer';

const SUBSCRIBED_TOPICS: KafkaTopic[] = [
  KAFKA_TOPICS.VENTA_REGISTRADA,
  KAFKA_TOPICS.STOCK_AJUSTADO,
  KAFKA_TOPICS.STOCK_INGRESADO,
  KAFKA_TOPICS.PRECIO_ACTUALIZADO,
  KAFKA_TOPICS.GASTO_REGISTRADO,
];

let consumer: Consumer | null = null;

async function evaluarStockBajo(
  idOrganizacion: number,
  idSucursal: number,
  idProducto: number,
  eventId: string,
): Promise<void> {
  const stock = await prisma.stockSucursal.findFirst({
    where: {
      idSucursal,
      idProducto,
      producto: { idOrganizacion },
    },
    include: {
      producto: { select: { nombre: true, pesoBolsaKg: true } },
    },
  });

  if (!stock) return;

  const claveUnica = `stock:${idSucursal}:${idProducto}`;
  const estaBajo = stock.activo && stock.cantidadDisponibleKg.lte(stock.stockMinimoKg);

  if (estaBajo) {
    const disponible = Number(stock.cantidadDisponibleKg);
    const minimo = Number(stock.stockMinimoKg);
    const peso = Number(stock.producto.pesoBolsaKg);
    const mensaje = `${stock.producto.nombre} (${peso} kg): ${disponible.toFixed(2)} kg disponibles (mín. ${minimo} kg)`;

    await prisma.alerta.upsert({
      where: { claveUnica },
      create: {
        idOrganizacion,
        idSucursal,
        idProducto,
        tipo: 'STOCK_BAJO',
        claveUnica,
        mensaje,
        resuelta: false,
        ultimoEventId: eventId,
      },
      update: {
        mensaje,
        resuelta: false,
        ultimoEventId: eventId,
      },
    });

    await publishDomainEvent({
      topic: KAFKA_TOPICS.STOCK_BAJO,
      idOrganizacion,
      idSucursal,
      payload: {
        idProducto,
        cantidadDisponibleKg: disponible,
        stockMinimoKg: minimo,
        mensaje,
      },
    });
  } else {
    await prisma.alerta.updateMany({
      where: { claveUnica, resuelta: false },
      data: { resuelta: true, ultimoEventId: eventId },
    });
  }
}

async function evaluarRentabilidadPeriodo(
  idOrganizacion: number,
  idSucursal: number,
  periodo: string,
  eventId: string,
): Promise<void> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) return;

  const { bySucursal } = await aggregatePeriodo([idSucursal], periodo);
  const resumen = summarizeBranchMetrics(bySucursal.get(idSucursal) ?? emptyMetrics());
  const claveUnica = `rentabilidad:${idSucursal}:${periodo}`;

  if (resumen._raw.rentabilidadNeta.lt(0)) {
    const montoFmt = Math.round(resumen.rentabilidadNeta).toLocaleString('es-AR');
    const mensaje = `Rentabilidad neta negativa en ${periodo}: $${montoFmt}`;
    await prisma.alerta.upsert({
      where: { claveUnica },
      create: {
        idOrganizacion,
        idSucursal,
        idProducto: null,
        tipo: 'RENTABILIDAD_NEGATIVA',
        claveUnica,
        mensaje,
        resuelta: false,
        ultimoEventId: eventId,
      },
      update: {
        mensaje,
        resuelta: false,
        ultimoEventId: eventId,
      },
    });
  } else {
    await prisma.alerta.updateMany({
      where: { claveUnica, resuelta: false },
      data: { resuelta: true, ultimoEventId: eventId },
    });
  }
}

/**
 * Procesa eventos de dominio de forma idempotente (seguro ante reentregas at-least-once de Kafka).
 */
export async function processDomainEvent(
  topic: string,
  envelope: DomainEventEnvelope<Record<string, unknown>>,
): Promise<void> {
  const { idOrganizacion, idSucursal, eventId, payload, timestamp } = envelope;

  if (topic === KAFKA_TOPICS.VENTA_REGISTRADA) {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const productIds = Array.from(
      new Set(
        items
          .map((it) =>
            typeof it === 'object' && it !== null
              ? Number((it as { idProducto?: unknown }).idProducto)
              : NaN,
          )
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    );

    for (const idProducto of productIds) {
      await evaluarStockBajo(idOrganizacion, idSucursal, idProducto, eventId);
    }
    await evaluarRentabilidadPeriodo(
      idOrganizacion,
      idSucursal,
      getArgentinaPeriodo(new Date(timestamp)),
      eventId,
    );
    return;
  }

  if (
    topic === KAFKA_TOPICS.STOCK_AJUSTADO ||
    topic === KAFKA_TOPICS.STOCK_INGRESADO ||
    topic === KAFKA_TOPICS.PRECIO_ACTUALIZADO
  ) {
    const idProducto = Number(payload.idProducto);
    if (Number.isInteger(idProducto) && idProducto > 0) {
      await evaluarStockBajo(idOrganizacion, idSucursal, idProducto, eventId);
    }
    return;
  }

  if (topic === KAFKA_TOPICS.GASTO_REGISTRADO) {
    const periodo =
      typeof payload.periodo === 'string'
        ? payload.periodo
        : getArgentinaPeriodo(new Date(timestamp));
    await evaluarRentabilidadPeriodo(idOrganizacion, idSucursal, periodo, eventId);
  }
}

export async function startAlertasConsumer(options?: {
  groupId?: string;
  fromBeginning?: boolean;
}): Promise<void> {
  if (!env.KAFKA_ENABLED || consumer) return;

  const groupId = options?.groupId ?? 'petshop-alertas-consumer';
  consumer = kafka.consumer({ groupId });
  await consumer.connect();

  for (const topic of SUBSCRIBED_TOPICS) {
    await consumer.subscribe({ topic, fromBeginning: options?.fromBeginning ?? false });
  }

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      if (!message.value) return;
      try {
        const envelope = JSON.parse(message.value.toString('utf8')) as DomainEventEnvelope<
          Record<string, unknown>
        >;
        await processDomainEvent(topic, envelope);
      } catch (err) {
        console.error(`Error procesando mensaje Kafka de topic "${topic}":`, err);
      }
    },
  });
}

export async function stopAlertasConsumer(): Promise<void> {
  if (!consumer) return;
  const current = consumer;
  consumer = null;
  await current.disconnect();
}
