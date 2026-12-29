-- CreateTable
CREATE TABLE `EdgeNode` (
    `id` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(191) NOT NULL,
    `alias` VARCHAR(191) NOT NULL,
    `patientAlias` VARCHAR(191) NOT NULL,
    `hardwareModel` VARCHAR(191) NOT NULL DEFAULT 'Elecrow CrowPanel 2.01" HMI ESP32-S3',
    `imuModel` VARCHAR(191) NOT NULL DEFAULT 'MPU-6050 (I2C 400 kHz, 200 Hz)',
    `batteryPct` INTEGER NOT NULL DEFAULT 100,
    `wifiConnected` BOOLEAN NOT NULL DEFAULT true,
    `i2cCalibrated` BOOLEAN NOT NULL DEFAULT true,
    `firmwareVersion` VARCHAR(191) NOT NULL DEFAULT 'v1.0.0-tt2',
    `svmLoaded` BOOLEAN NOT NULL DEFAULT true,
    `heapUsagePct` DOUBLE NOT NULL DEFAULT 24.5,
    `lastLatencyMs` DOUBLE NOT NULL DEFAULT 18.4,
    `pendingNvsCount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'MONITOREANDO',
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EdgeNode_deviceId_key`(`deviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FallAlert` (
    `id` VARCHAR(191) NOT NULL,
    `nodeId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(191) NOT NULL,
    `userIdentifier` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL DEFAULT 'CAIDA_CONFIRMADA',
    `severity` VARCHAR(191) NOT NULL DEFAULT 'CRITICA',
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVA',
    `channel` VARCHAR(191) NOT NULL DEFAULT 'HTTP_WIFI',
    `preAlertSeconds` INTEGER NOT NULL DEFAULT 30,
    `cancelledManually` BOOLEAN NOT NULL DEFAULT false,
    `retryCount` INTEGER NOT NULL DEFAULT 0,
    `rawSignalIncluded` BOOLEAN NOT NULL DEFAULT false,
    `privacyVerified` BOOLEAN NOT NULL DEFAULT true,
    `payloadJson` TEXT NOT NULL,
    `notes` TEXT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `acknowledgedAt` DATETIME(3) NULL,
    `acknowledgedBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `FallAlert_status_receivedAt_idx`(`status`, `receivedAt`),
    INDEX `FallAlert_nodeId_occurredAt_idx`(`nodeId`, `occurredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EventLog` (
    `id` VARCHAR(191) NOT NULL,
    `nodeId` VARCHAR(191) NULL,
    `deviceId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `level` VARCHAR(191) NOT NULL DEFAULT 'INFO',
    `message` VARCHAR(191) NOT NULL,
    `metadataJson` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EventLog_category_createdAt_idx`(`category`, `createdAt`),
    INDEX `EventLog_deviceId_createdAt_idx`(`deviceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `FallAlert` ADD CONSTRAINT `FallAlert_nodeId_fkey` FOREIGN KEY (`nodeId`) REFERENCES `EdgeNode`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventLog` ADD CONSTRAINT `EventLog_nodeId_fkey` FOREIGN KEY (`nodeId`) REFERENCES `EdgeNode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
