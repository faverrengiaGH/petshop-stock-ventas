-- CreateTable
CREATE TABLE `ALERTA` (
    `id_alerta` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `id_sucursal` INTEGER NOT NULL,
    `id_producto` INTEGER NULL,
    `tipo` ENUM('STOCK_BAJO', 'RENTABILIDAD_NEGATIVA') NOT NULL,
    `clave_unica` VARCHAR(80) NOT NULL,
    `mensaje` VARCHAR(255) NOT NULL,
    `resuelta` BOOLEAN NOT NULL DEFAULT false,
    `ultimo_event_id` VARCHAR(36) NULL,
    `fecha_creacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `fecha_actualizacion` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ALERTA_clave_unica_key`(`clave_unica`),
    INDEX `ALERTA_id_organizacion_resuelta_idx`(`id_organizacion`, `resuelta`),
    INDEX `ALERTA_id_sucursal_resuelta_idx`(`id_sucursal`, `resuelta`),
    INDEX `ALERTA_id_producto_idx`(`id_producto`),
    PRIMARY KEY (`id_alerta`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ALERTA` ADD CONSTRAINT `ALERTA_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ALERTA` ADD CONSTRAINT `ALERTA_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ALERTA` ADD CONSTRAINT `ALERTA_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE SET NULL ON UPDATE CASCADE;
