ALTER TABLE `bookmarkTexts` ADD COLUMN `textKind` text CHECK (`textKind` IN ('note', 'quote'));
--> statement-breakpoint
ALTER TABLE `bookmarkTexts` ADD COLUMN `quoteAuthor` text;
