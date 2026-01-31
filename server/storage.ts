import { db } from "./db";
import { users, type User, type InsertUser, settings, type Setting, type InsertSetting } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByDiscordId(discordId: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(discordId: string, updates: Partial<User>): Promise<User | undefined>;
  getSettings(): Promise<Settings>;
  updateSettings(updates: Partial<Settings>): Promise<Settings>;
  getSetting(key: string): Promise<Setting | undefined>;
  updateSetting(key: string, value: string): Promise<Setting>;
}

export interface Settings {
  autoVerify: boolean;
  manualReview: boolean;
  ephemeralResponses: boolean;
  smartCleanup: boolean;
  welcomeMessages: boolean;
  staffLogging: boolean;
  streakTracking: boolean;
  dmNotifications: boolean;
  roleSync: boolean;
  debugMode: boolean;
}

export class DatabaseStorage implements IStorage {
  async getSettings(): Promise<Settings> {
    const allSettings = await db.select().from(settings);
    const defaults: Settings = {
      autoVerify: true,
      manualReview: true,
      ephemeralResponses: true,
      smartCleanup: true,
      welcomeMessages: true,
      staffLogging: true,
      streakTracking: true,
      dmNotifications: true,
      roleSync: true,
      debugMode: false,
    };

    allSettings.forEach(s => {
      if (s.key in defaults) {
        (defaults as any)[s.key] = s.value === 'true';
      }
    });

    return defaults;
  }

  async updateSettings(updates: Partial<Settings>): Promise<Settings> {
    for (const [key, value] of Object.entries(updates)) {
      await this.updateSetting(key, String(value));
    }
    return this.getSettings();
  }
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByDiscordId(discordId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.discordId, discordId));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(discordId: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.discordId, discordId))
      .returning();
    return user;
  }

  async getSetting(key: string): Promise<Setting | undefined> {
    const [setting] = await db.select().from(settings).where(eq(settings.key, key));
    return setting;
  }

  async updateSetting(key: string, value: string): Promise<Setting> {
    const [setting] = await db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value }
      })
      .returning();
    return setting;
  }
}

export const storage = new DatabaseStorage();
