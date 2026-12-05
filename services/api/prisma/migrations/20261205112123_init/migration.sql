-- CreateTable
CREATE TABLE `ORGANIZACION` (
    `id_organizacion` INTEGER NOT NULL AUTO_INCREMENT,
    `nombre` VARCHAR(100) NOT NULL,
    `activa` BOOLEAN NOT NULL DEFAULT true,
    `fecha_creacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id_organizacion`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SUCURSAL` (
    `id_sucursal` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `nombre` VARCHAR(80) NOT NULL,
    `direccion` VARCHAR(150) NOT NULL,
    `activa` BOOLEAN NOT NULL DEFAULT true,

    INDEX `SUCURSAL_id_organizacion_idx`(`id_organizacion`),
    UNIQUE INDEX `SUCURSAL_id_organizacion_nombre_key`(`id_organizacion`, `nombre`),
    PRIMARY KEY (`id_sucursal`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `USUARIO` (
    `id_usuario` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `id_sucursal` INTEGER NULL,
    `nombre` VARCHAR(100) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `rol` ENUM('ENCARGADO', 'ADMINISTRADOR') NOT NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,
    `intentos_fallidos` INTEGER NOT NULL DEFAULT 0,
    `bloqueado_hasta` DATETIME(3) NULL,

    UNIQUE INDEX `USUARIO_email_key`(`email`),
    INDEX `USUARIO_id_organizacion_idx`(`id_organizacion`),
    INDEX `USUARIO_id_sucursal_idx`(`id_sucursal`),
    PRIMARY KEY (`id_usuario`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PRODUCTO` (
    `id_producto` INTEGER NOT NULL AUTO_INCREMENT,
    `id_organizacion` INTEGER NOT NULL,
    `nombre` VARCHAR(120) NOT NULL,
    `marca` VARCHAR(60) NOT NULL,
    `categoria` VARCHAR(60) NOT NULL,
    `peso_bolsa_kg` DECIMAL(10, 3) NOT NULL,

    INDEX `PRODUCTO_id_organizacion_idx`(`id_organizacion`),
    INDEX `PRODUCTO_id_organizacion_categoria_idx`(`id_organizacion`, `categoria`),
    PRIMARY KEY (`id_producto`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `STOCK_SUCURSAL` (
    `id_sucursal` INTEGER NOT NULL,
    `id_producto` INTEGER NOT NULL,
    `cantidad_disponible_kg` DECIMAL(10, 3) NOT NULL DEFAULT 0,
    `precio_venta_bolsa` DECIMAL(10, 2) NULL,
    `precio_venta_kg` DECIMAL(10, 2) NULL,
    `promocion_porcentaje` DECIMAL(5, 2) NULL,
    `stock_minimo_kg` DECIMAL(10, 3) NOT NULL DEFAULT 0,
    `activo` BOOLEAN NOT NULL DEFAULT true,

    INDEX `STOCK_SUCURSAL_id_producto_idx`(`id_producto`),
    PRIMARY KEY (`id_sucursal`, `id_producto`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LOTE` (
    `id_lote` INTEGER NOT NULL AUTO_INCREMENT,
    `id_producto` INTEGER NOT NULL,
    `id_sucursal` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `cantidad_ingresada_kg` DECIMAL(10, 3) NOT NULL,
    `cantidad_restante_kg` DECIMAL(10, 3) NOT NULL,
    `precio_compra_kg` DECIMAL(10, 2) NOT NULL,
    `es_stock_inicial` BOOLEAN NOT NULL DEFAULT false,
    `fecha_ingreso` DATE NOT NULL,

    INDEX `LOTE_id_sucursal_id_producto_fecha_ingreso_id_lote_idx`(`id_sucursal`, `id_producto`, `fecha_ingreso`, `id_lote`),
    INDEX `LOTE_id_usuario_idx`(`id_usuario`),
    PRIMARY KEY (`id_lote`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VENTA` (
    `id_venta` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `fecha_hora` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `total` DECIMAL(10, 2) NOT NULL,

    INDEX `VENTA_id_sucursal_fecha_hora_idx`(`id_sucursal`, `fecha_hora`),
    INDEX `VENTA_id_usuario_idx`(`id_usuario`),
    PRIMARY KEY (`id_venta`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DETALLE_VENTA` (
    `id_detalle` INTEGER NOT NULL AUTO_INCREMENT,
    `id_venta` INTEGER NOT NULL,
    `id_producto` INTEGER NOT NULL,
    `formato` ENUM('BOLSA', 'KG') NOT NULL,
    `cantidad` DECIMAL(10, 3) NOT NULL,
    `kg_descontados` DECIMAL(10, 3) NOT NULL,
    `precio_aplicado` DECIMAL(10, 2) NOT NULL,
    `descuento_promocion` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `subtotal` DECIMAL(10, 2) NOT NULL,

    INDEX `DETALLE_VENTA_id_venta_idx`(`id_venta`),
    INDEX `DETALLE_VENTA_id_producto_idx`(`id_producto`),
    PRIMARY KEY (`id_detalle`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CONSUMO_LOTE` (
    `id_detalle` INTEGER NOT NULL,
    `id_lote` INTEGER NOT NULL,
    `cantidad_consumida_kg` DECIMAL(10, 3) NOT NULL,
    `costo_unitario_kg` DECIMAL(10, 2) NOT NULL,

    INDEX `CONSUMO_LOTE_id_lote_idx`(`id_lote`),
    PRIMARY KEY (`id_detalle`, `id_lote`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AJUSTE_STOCK` (
    `id_ajuste` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `id_producto` INTEGER NOT NULL,
    `id_lote` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `tipo` ENUM('MERMA_CIERRE_BOLSA', 'AJUSTE_MANUAL') NOT NULL,
    `cantidad_kg` DECIMAL(10, 3) NOT NULL,
    `motivo` VARCHAR(255) NOT NULL,
    `fecha_hora` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AJUSTE_STOCK_id_sucursal_fecha_hora_idx`(`id_sucursal`, `fecha_hora`),
    INDEX `AJUSTE_STOCK_id_producto_idx`(`id_producto`),
    INDEX `AJUSTE_STOCK_id_lote_idx`(`id_lote`),
    INDEX `AJUSTE_STOCK_id_usuario_idx`(`id_usuario`),
    PRIMARY KEY (`id_ajuste`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GASTO_FIJO` (
    `id_gasto` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `descripcion` VARCHAR(150) NOT NULL,
    `monto` DECIMAL(10, 2) NOT NULL,
    `periodo` CHAR(7) NOT NULL,

    INDEX `GASTO_FIJO_id_sucursal_periodo_idx`(`id_sucursal`, `periodo`),
    PRIMARY KEY (`id_gasto`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ANOTACION` (
    `id_anotacion` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `contenido` TEXT NOT NULL,
    `fecha_creacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ANOTACION_id_sucursal_fecha_creacion_idx`(`id_sucursal`, `fecha_creacion`),
    INDEX `ANOTACION_id_usuario_idx`(`id_usuario`),
    PRIMARY KEY (`id_anotacion`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CONTACTO_SUCURSAL` (
    `id_contacto` INTEGER NOT NULL AUTO_INCREMENT,
    `id_sucursal` INTEGER NOT NULL,
    `nombre` VARCHAR(100) NOT NULL,
    `telefono` VARCHAR(40) NOT NULL,
    `detalle` VARCHAR(150) NULL,

    INDEX `CONTACTO_SUCURSAL_id_sucursal_idx`(`id_sucursal`),
    PRIMARY KEY (`id_contacto`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SUCURSAL` ADD CONSTRAINT `SUCURSAL_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `USUARIO` ADD CONSTRAINT `USUARIO_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `USUARIO` ADD CONSTRAINT `USUARIO_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PRODUCTO` ADD CONSTRAINT `PRODUCTO_id_organizacion_fkey` FOREIGN KEY (`id_organizacion`) REFERENCES `ORGANIZACION`(`id_organizacion`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `STOCK_SUCURSAL` ADD CONSTRAINT `STOCK_SUCURSAL_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `STOCK_SUCURSAL` ADD CONSTRAINT `STOCK_SUCURSAL_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LOTE` ADD CONSTRAINT `LOTE_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LOTE` ADD CONSTRAINT `LOTE_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LOTE` ADD CONSTRAINT `LOTE_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VENTA` ADD CONSTRAINT `VENTA_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VENTA` ADD CONSTRAINT `VENTA_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DETALLE_VENTA` ADD CONSTRAINT `DETALLE_VENTA_id_venta_fkey` FOREIGN KEY (`id_venta`) REFERENCES `VENTA`(`id_venta`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DETALLE_VENTA` ADD CONSTRAINT `DETALLE_VENTA_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CONSUMO_LOTE` ADD CONSTRAINT `CONSUMO_LOTE_id_detalle_fkey` FOREIGN KEY (`id_detalle`) REFERENCES `DETALLE_VENTA`(`id_detalle`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CONSUMO_LOTE` ADD CONSTRAINT `CONSUMO_LOTE_id_lote_fkey` FOREIGN KEY (`id_lote`) REFERENCES `LOTE`(`id_lote`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AJUSTE_STOCK` ADD CONSTRAINT `AJUSTE_STOCK_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AJUSTE_STOCK` ADD CONSTRAINT `AJUSTE_STOCK_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `PRODUCTO`(`id_producto`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AJUSTE_STOCK` ADD CONSTRAINT `AJUSTE_STOCK_id_lote_fkey` FOREIGN KEY (`id_lote`) REFERENCES `LOTE`(`id_lote`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AJUSTE_STOCK` ADD CONSTRAINT `AJUSTE_STOCK_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GASTO_FIJO` ADD CONSTRAINT `GASTO_FIJO_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ANOTACION` ADD CONSTRAINT `ANOTACION_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ANOTACION` ADD CONSTRAINT `ANOTACION_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `USUARIO`(`id_usuario`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CONTACTO_SUCURSAL` ADD CONSTRAINT `CONTACTO_SUCURSAL_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `SUCURSAL`(`id_sucursal`) ON DELETE RESTRICT ON UPDATE CASCADE;
