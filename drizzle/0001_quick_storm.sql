CREATE TABLE `forecast_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reservoirId` varchar(32) NOT NULL,
	`modelSpec` varchar(64) NOT NULL,
	`horizon` int NOT NULL DEFAULT 12,
	`rmse` double,
	`mae` double,
	`mape` double,
	`droughtScore` double,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `forecast_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scenarios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`reservoirId` varchar(32) NOT NULL,
	`rainfallShock` double NOT NULL DEFAULT 0,
	`snowpackShock` double NOT NULL DEFAULT 0,
	`soilShock` double NOT NULL DEFAULT 0,
	`resultInflowChange` double,
	`droughtScore` double,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scenarios_id` PRIMARY KEY(`id`)
);
