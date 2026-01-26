import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { client, sendVerificationMessage } from "./bot";
import { logBuffer } from "./index";
import { google } from "googleapis";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import MemoryStore from "memorystore";

const SessionStore = MemoryStore(session);

// Hardcoded for now, but should be env or fetched
const TARGET_YOUTUBE_CHANNEL_ID = "UC..."; // Need real ID for @flogaminggg

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Setup Session for OAuth
  app.use(session({
    cookie: { maxAge: 86400000 },
    store: new SessionStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    }),
    resave: false,
    saveUninitialized: false,
    secret: process.env.SESSION_SECRET || 'keyboard cat'
  }));

  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user: any, done) => {
    done(null, user);
  });

  passport.deserializeUser((user: any, done) => {
    done(null, user);
  });
  
  // Google Strategy
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    const host = process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(',')[0] || `${process.env.REPL_ID}.id.replit.app`;
    
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `https://${host}/api/auth/google/callback`,
        scope: ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/youtube.readonly'],
        passReqToCallback: true,
        userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo"
      },
      async (req: any, accessToken, refreshToken, profile, done) => {
        return done(null, { profile, accessToken });
      }
    ));
  }

  // Auth Routes
  app.get('/api/auth/youtube', (req, res, next) => {
    const discordId = req.query.discordId as string;
    if (!discordId) return res.status(400).send("Missing discordId");
    
    // Store discordId in session or state
    // Using 'state' param in OAuth is best practice
    const state = Buffer.from(JSON.stringify({ discordId })).toString('base64');
    
    passport.authenticate('google', { 
        scope: ['https://www.googleapis.com/auth/youtube.readonly'],
        state: state,
        prompt: 'consent',
        accessType: 'offline'
    })(req, res, next);
  });

  app.get('/api/auth/google/callback', 
    passport.authenticate('google', { failureRedirect: '/failure' }),
    async (req: any, res) => {
      try {
        // Retrieve state
        const stateStr = req.query.state as string;
        const state = JSON.parse(Buffer.from(stateStr, 'base64').toString());
        const discordId = state.discordId;
        const accessToken = req.user.accessToken;

        // Check Subscription
        const youtube = google.youtube('v3');
        // We need to check if the authenticated user is subscribed to TARGET_YOUTUBE_CHANNEL_ID
        // List subscriptions of the authenticated user
        
        // Note: For @flogaminggg, we need their Channel ID. 
        // I'll try to resolve it dynamically or assume the user sets it.
        // For now, I'll assume we check against a specific ID.
        // I will search for @flogaminggg's ID via search tool to be helpful, or just use placeholder.
        
        let isSubscribed = false;
        let pageToken = undefined;
        
        // We need to paginate if they have many subs
        do {
            const response = await youtube.subscriptions.list({
                access_token: accessToken,
                part: ['snippet'],
                mine: true,
                maxResults: 50,
                pageToken
            });
            
            const subs = response.data.items || [];
            // Check if any sub matches our target
            // TARGET_CHANNEL_ID must be set in env
            const targetId = process.env.YOUTUBE_CHANNEL_ID;
            
            if (subs.some(sub => sub.snippet?.resourceId?.channelId === targetId)) {
                isSubscribed = true;
                break;
            }
            
            pageToken = response.data.nextPageToken;
        } while (pageToken);

        // Update DB
        let user = await storage.getUserByDiscordId(discordId);
        if (!user) {
            user = await storage.createUser({
                discordId,
                youtubeChannelId: req.user.profile.id,
                isSubscribed
            });
        } else {
             // Update
             user = await storage.updateUser(discordId, {
                 isSubscribed
             });
        }
        
        if (isSubscribed) {
            // Give Role
            // We need to fetch the guild and member.
            // Since we don't have the guild ID in context easily (unless env),
            // we iterate or use env.
             const guildId = process.env.GUILD_ID;
             const roleId = process.env.VERIFIED_ROLE_ID;
             
             if (guildId && roleId) {
                 const guild = await client.guilds.fetch(guildId);
                 const member = await guild.members.fetch(discordId);
                 await member.roles.add(roleId);
                 const unverifiedRoleId = "1287746149029118034";
                 await member.roles.remove(unverifiedRoleId).catch(console.error);
                 
                 // Send ephemeral confirmation? 
                 // We are in a web request here, not discord interaction.
                 // We can try to DM user?
                 try {
                     await member.send("You have been verified and the role has been assigned!");
                 } catch (e) {
                     // User might have DMs off
                 }
             }
             
             res.send("Verification successful! You can close this window.");
        } else {
             res.send(`Verification failed. You are not subscribed to the channel (ID: ${process.env.YOUTUBE_CHANNEL_ID}). Please subscribe and try again.`);
        }

      } catch (err) {
        console.error(err);
        res.status(500).send("Error during verification.");
      }
    }
  );

  // Pie command - send verification message via shell
  app.get('/pie', async (req, res) => {
    const result = await sendVerificationMessage();
    res.send(result);
  });

  app.get('/api/bot/status', (req, res) => {
    res.json({ online: client.isReady() });
  });

  app.get('/api/bot/logs', (req, res) => {
    res.json({ logs: logBuffer });
  });

  // Start Bot
  if (process.env.DISCORD_TOKEN) {
      try {
        await client.login(process.env.DISCORD_TOKEN);
      } catch (e) {
        console.error("Failed to login bot:", e);
      }
  }

  return httpServer;
}
