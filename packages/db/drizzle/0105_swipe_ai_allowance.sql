CREATE TABLE `swipeAiAllowance` (
  `userId` text PRIMARY KEY NOT NULL REFERENCES `user`(`id`) ON DELETE cascade,
  `weeklyReserve` integer DEFAULT 5 NOT NULL CHECK (`weeklyReserve` BETWEEN 0 AND 50),
  `sessionReserve` integer DEFAULT 10 NOT NULL CHECK (`sessionReserve` BETWEEN 0 AND 50),
  `weeklyRemaining` real,
  `sessionRemaining` real,
  `checkedAt` integer
);
