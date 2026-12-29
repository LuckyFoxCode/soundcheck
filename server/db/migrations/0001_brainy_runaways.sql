ALTER TABLE `studios` ADD `format` text DEFAULT 'podcast' NOT NULL;--> statement-breakpoint
ALTER TABLE `studios` ADD `image_url` text;--> statement-breakpoint
CREATE INDEX `bookings_studio_date_idx` ON `bookings` (`studio_id`,`date`);--> statement-breakpoint
CREATE INDEX `bookings_date_idx` ON `bookings` (`date`);--> statement-breakpoint
CREATE INDEX `maintenance_blocks_studio_date_idx` ON `maintenance_blocks` (`studio_id`,`date`);