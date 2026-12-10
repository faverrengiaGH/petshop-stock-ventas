-- AlterTable
ALTER TABLE `GASTO_FIJO` ADD COLUMN `id_concepto` INTEGER NULL;

-- CreateTable
CREATE TABLE `CONCEPTO_GASTO` (
    `id_concepto` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `nombre` VARCHAR(80) NOT NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,

    INDEX `CONCEPTO_GASTO_id_organizacion_idx`(`id_organizacion`),
    UNIQUE INDEX `CONCEPTO_GASTO_id_organizacion_nombre_key`(`id_organizacion`, `nombre`),
    PRIMARY KEY (`id_concepto`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `GASTO_FIJO_id_concepto_idx` ON `GASTO_FIJO`(`id_concepto`);

-- AddForeignKey
ALTER TABLE `CONCEPTO_GASTO` ADD CONSTRAINT `CONCEPTO_GASTO_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GASTO_FIJO` ADD CONSTRAINT `GASTO_FIJO_id_concepto_fkey` FOREIGN KEY (`id_concepto`) REFERENCES `CONCEPTO_GASTO`(`id_concepto`) ON DELETE SET NULL ON UPDATE CASCADE;
