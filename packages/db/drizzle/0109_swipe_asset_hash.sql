ALTER TABLE `assets` ADD COLUMN `swipeSha256` text;
--> statement-breakpoint
CREATE INDEX `assets_swipe_hash_idx` ON `assets` (`userId`, `swipeSha256`);

--> statement-breakpoint
ALTER TABLE `assets` ADD COLUMN `swipeVisualHash` text;
