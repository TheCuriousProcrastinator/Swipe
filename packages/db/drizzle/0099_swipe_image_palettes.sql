CREATE TABLE `swipeImagePalettes` (
	`bookmarkId` text PRIMARY KEY NOT NULL,
	`assetId` text NOT NULL,
	`algorithmVersion` integer NOT NULL,
	`colors` text NOT NULL,
	FOREIGN KEY (`bookmarkId`) REFERENCES `bookmarks`(`id`) ON UPDATE no action ON DELETE cascade
);
