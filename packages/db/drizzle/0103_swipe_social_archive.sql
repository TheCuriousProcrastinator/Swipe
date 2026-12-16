CREATE TABLE `swipeSocialArchives` (
  `bookmarkId` text PRIMARY KEY NOT NULL REFERENCES `bookmarks`(`id`) ON DELETE CASCADE,
  `url` text NOT NULL,
  `status` text NOT NULL,
  `requestId` text,
  `runId` text,
  `creator` text,
  `caption` text,
  `publishedAt` text,
  `media` text,
  `updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `swipeSocialCharges` (
  `id` text PRIMARY KEY NOT NULL,
  `month` text NOT NULL,
  `reservedMicros` integer NOT NULL,
  `settledMicros` integer,
  `runId` text,
  `claimedAt` integer NOT NULL,
  `finishedAt` integer
);
--> statement-breakpoint
CREATE INDEX `swipeSocialCharges_month_idx` ON `swipeSocialCharges` (`month`);
