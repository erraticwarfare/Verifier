import { pgTable, text, serial, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  discordId: text("discord_id").notNull().unique(),
  youtubeChannelId: text("youtube_channel_id"),
  isSubscribed: boolean("is_subscribed").default(false),
  verifiedAt: timestamp("verified_at"),
  chatStreak: serial("chat_streak").default(0),
  lastChatAt: timestamp("last_chat_at"),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true, verifiedAt: true });

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
