CREATE TABLE `swipeImageIntelligence` (
	`bookmarkId` text PRIMARY KEY NOT NULL,
	`assetId` text NOT NULL,
	`model` text NOT NULL,
	`promptVersion` integer NOT NULL,
	`status` text NOT NULL,
	`requestId` text,
	`result` text,
	`error` text,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`bookmarkId`) REFERENCES `bookmarks`(`id`) ON UPDATE no action ON DELETE cascade
);
