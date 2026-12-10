-- CreateTable
CREATE TABLE `AUDITORIA_VENTA` (
    `id_auditoria` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `id_venta` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `accion` VARCHAR(30) NOT NULL,
    `motivo` VARCHAR(255) NOT NULL,
    `resumen_anterior` TEXT NOT NULL,
    `resumen_nuevo` TEXT NOT NULL,
    `fecha_hora` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AUDITORIA_VENTA_id_sucursal_fecha_hora_idx`(`id_sucursal`, `fecha_hora`),
    INDEX `AUDITORIA_VENTA_id_venta_idx`(`id_venta`),
    PRIMARY KEY (`id_auditoria`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AUDITORIA_VENTA` ADD CONSTRAINT `AUDITORIA_VENTA_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AUDITORIA_VENTA` ADD CONSTRAINT `AUDITORIA_VENTA_id_venta_fkey` FOREIGN KEY (`id_venta`) REFERENCES `VENTA`(`id_venta`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AUDITORIA_VENTA` ADD CONSTRAINT `AUDITORIA_VENTA_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;
