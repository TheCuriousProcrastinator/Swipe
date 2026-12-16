CREATE TABLE `swipeSourceDiscovery` (
  `bookmarkId` text PRIMARY KEY NOT NULL,
  `assetId` text NOT NULL,
  `requestId` text NOT NULL,
  `status` text NOT NULL,
  `evidence` text,
  `updatedAt` integer NOT NULL,
  FOREIGN KEY (`bookmarkId`) REFERENCES `bookmarks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `swipeSourceRequests` (
  `id` text PRIMARY KEY NOT NULL,
  `month` text NOT NULL,
  `createdAt` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `swipeSourceRequests_month_idx` ON `swipeSourceRequests` (`month`);
