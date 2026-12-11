-- AlterTable
ALTER TABLE `LOTE` ADD COLUMN `fecha_vencimiento` DATE NULL;

-- AlterTable
ALTER TABLE `VENTA` ADD COLUMN `anulada` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `fecha_anulacion` DATETIME(3) NULL,
    ADD COLUMN `id_usuario_anulacion` INTEGER NULL,
    ADD COLUMN `metodo_pago` ENUM('EFECTIVO', 'TRANSFERENCIA', 'DEBITO', 'CREDITO') NOT NULL DEFAULT 'EFECTIVO',
    ADD COLUMN `motivo_anulacion` VARCHAR(255) NULL;

-- CreateTable
CREATE TABLE `TRANSFERENCIA_STOCK` (
    `id_transferencia` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `id_sucursal_origen` INTEGER NOT NULL,
    `id_sucursal_destino` INTEGER NOT NULL,
    `id_producto` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `cantidad_kg` DECIMAL(10, 3) NOT NULL,
    `costo_fifo_total` DECIMAL(10, 2) NOT NULL,
    `motivo` VARCHAR(255) NULL,
    `fecha_hora` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TRANSFERENCIA_STOCK_id_organizacion_fecha_hora_idx`(`id_organizacion`, `fecha_hora`),
    INDEX `TRANSFERENCIA_STOCK_id_sucursal_origen_idx`(`id_sucursal_origen`),
    INDEX `TRANSFERENCIA_STOCK_id_sucursal_destino_idx`(`id_sucursal_destino`),
    INDEX `TRANSFERENCIA_STOCK_id_producto_idx`(`id_producto`),
    PRIMARY KEY (`id_transferencia`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HISTORIAL_PRECIO` (
    `id_historial` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `id_sucursal` INTEGER NOT NULL,
    `id_producto` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `precio_bolsa_anterior` DECIMAL(10, 2) NULL,
    `precio_bolsa_nuevo` DECIMAL(10, 2) NULL,
    `precio_kg_anterior` DECIMAL(10, 2) NULL,
    `precio_kg_nuevo` DECIMAL(10, 2) NULL,
    `variacion_bolsa_pct` DECIMAL(7, 2) NULL,
    `variacion_kg_pct` DECIMAL(7, 2) NULL,
    `fecha_hora` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `HISTORIAL_PRECIO_id_organizacion_fecha_hora_idx`(`id_organizacion`, `fecha_hora`),
    INDEX `HISTORIAL_PRECIO_id_sucursal_fecha_hora_idx`(`id_sucursal`, `fecha_hora`),
    INDEX `HISTORIAL_PRECIO_id_producto_idx`(`id_producto`),
    PRIMARY KEY (`id_historial`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `VENTA_id_usuario_anulacion_idx` ON `VENTA`(`id_usuario_anulacion`);

-- AddForeignKey
ALTER TABLE `VENTA` ADD CONSTRAINT `VENTA_id_usuario_anulacion_fkey` FOREIGN KEY (`id_usuario_anulacion`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TRANSFERENCIA_STOCK` ADD CONSTRAINT `TRANSFERENCIA_STOCK_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TRANSFERENCIA_STOCK` ADD CONSTRAINT `TRANSFERENCIA_STOCK_id_sucursal_origen_fkey` FOREIGN KEY (`id_sucursal_origen`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TRANSFERENCIA_STOCK` ADD CONSTRAINT `TRANSFERENCIA_STOCK_id_sucursal_destino_fkey` FOREIGN KEY (`id_sucursal_destino`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TRANSFERENCIA_STOCK` ADD CONSTRAINT `TRANSFERENCIA_STOCK_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TRANSFERENCIA_STOCK` ADD CONSTRAINT `TRANSFERENCIA_STOCK_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `HISTORIAL_PRECIO` ADD CONSTRAINT `HISTORIAL_PRECIO_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `HISTORIAL_PRECIO` ADD CONSTRAINT `HISTORIAL_PRECIO_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `HISTORIAL_PRECIO` ADD CONSTRAINT `HISTORIAL_PRECIO_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `HISTORIAL_PRECIO` ADD CONSTRAINT `HISTORIAL_PRECIO_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;
