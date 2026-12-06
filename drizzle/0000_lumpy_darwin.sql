CREATE TABLE `api_usage` (
	`account` text NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`account`, `day`, `kind`)
);
--> statement-breakpoint
CREATE TABLE `auth_records` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_expiry_idx` ON `auth_records` (`expires`);