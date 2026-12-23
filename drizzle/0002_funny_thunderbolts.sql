CREATE TABLE `alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reservoirId` varchar(32) NOT NULL,
	`metric` varchar(64) NOT NULL,
	`threshold` double NOT NULL,
	`condition` varchar(16) NOT NULL DEFAULT 'above',
	`channel` varchar(32) NOT NULL DEFAULT 'dashboard',
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
