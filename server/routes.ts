import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { client, sendVerificationMessage, NOTIFICATION_CHANNEL_ID, WELCOME_CHANNEL_ID, STAFF_CHANNEL_ID } from "./bot";
import { logBuffer } from "./index";
import { google } from "googleapis";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as DiscordStrategy } from "passport-discord";
import session from "express-session";
import MemoryStore from "memorystore";

const SessionStore = MemoryStore(session);

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.use(session({
    cookie: { 
      maxAge: 86400000 * 7, // 7 days
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'lax'
    },
    store: new SessionStore({
      checkPeriod: 86400000
    }),
    resave: true,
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
  
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    const host = process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(',')[0] || `${process.env.REPL_ID}.id.replit.app`;
    
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `https://${host}/api/auth/google/callback`,
        scope: ['https://www.googleapis.com/auth/youtube.readonly'],
        passReqToCallback: true,
        skipUserProfile: true
      },
      async (req: any, accessToken, refreshToken, profile, done) => {
        return done(null, { profile: { id: 'youtube-user' }, accessToken });
      }
    ));
  }

  if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET) {
    const host = process.env.BASE_URL;
    console.log("Registering Discord Strategy...");
    console.log("HOST VALUE:", process.env.BASE_URL);
    passport.use(new DiscordStrategy({
      clientID: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      callbackURL: `${host}/api/auth/discord/callback`,
      scope: ['identify', 'guilds']
    }, (accessToken, refreshToken, profile, done) => {
      return done(null, profile);
    }));
  } else {
    console.warn("DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET not set. Discord login disabled.");
  }

  app.get('/api/auth/discord', passport.authenticate('discord'));
  app.get('/api/auth/discord/callback', passport.authenticate('discord', {
    failureRedirect: '/login'
  }), (req: any, res) => {
    const user = req.user as any;
    
    // Store relevant guild info in the session
    req.session.guilds = user.guilds.map((g: any) => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      isAdmin: (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8),
      botInGuild: client.guilds.cache.has(g.id)
    }));

    // Check if user has Administrator permissions (0x8) in ANY guild the bot is also in
    const isAdmin = req.session.guilds.some((g: any) => g.isAdmin && g.botInGuild);

    if (isAdmin || user.id === "your_id_here") { // Add override if needed
      res.redirect('/');
    } else {
      req.logout(() => {
        res.status(403).send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Access Denied</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
              .card { background-color: #1e293b; padding: 2rem; border-radius: 1rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; border: 1px solid #334155; }
              .icon { font-size: 3rem; margin-bottom: 1rem; }
              h1 { margin: 0 0 1rem; font-size: 1.5rem; color: #f87171; }
              p { color: #94a3b8; line-height: 1.5; margin-bottom: 2rem; }
              .button { background-color: #3b82f6; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; transition: background-color 0.2s; display: inline-block; }
              .button:hover { background-color: #2563eb; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="icon">🚫</div>
              <h1>Access Denied</h1>
              <p>You do not have Administrator permissions in a server where the bot is present. Only server administrators can access this dashboard.</p>
              <a href="/" class="button">Back to Home</a>
            </div>
          </body>
          </html>
        `);
      });
    }
  });

  app.get('/api/user', (req: any, res) => {
    if (req.isAuthenticated()) {
      res.json({
        ...req.user,
        guilds: req.session.guilds || []
      });
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  app.post('/api/logout', (req, res) => {
    req.logout(() => {
      res.sendStatus(200);
    });
  });

  app.get('/api/auth/youtube', (req, res, next) => {
    const discordId = req.query.discordId as string;
    if (!discordId) return res.status(400).send("Missing discordId");
    const state = Buffer.from(JSON.stringify({ discordId })).toString('base64');
    passport.authenticate('google', { 
        scope: ['https://www.googleapis.com/auth/youtube.readonly'],
        state: state,
        prompt: 'consent',
        accessType: 'offline'
    })(req, res, next);
  });

  app.get('/api/auth/google/callback', (req, res, next) => {
    passport.authenticate('google', async (err: any, user: any) => {
      if (err || !user) {
        console.error("OAuth Callback Error:", err);
        return res.status(500).send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Verification Error</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
              .card { background-color: #1e293b; padding: 2rem; border-radius: 1rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; border: 1px solid #334155; }
              .icon { font-size: 3rem; margin-bottom: 1rem; }
              h1 { margin: 0 0 1rem; font-size: 1.5rem; color: #f87171; }
              p { color: #94a3b8; line-height: 1.5; margin-bottom: 2rem; }
              .button { background-color: #3b82f6; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; transition: background-color 0.2s; display: inline-block; }
              .button:hover { background-color: #2563eb; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="icon">⚠️</div>
              <h1>Something went wrong</h1>
              <p>An unexpected error occurred during verification. This often happens if the link has expired or was already used. Please try starting the verification process again in Discord.</p>
              <a href="#" class="button" onclick="window.close()">Close and Try Again</a>
            </div>
          </body>
          </html>
        `);
      }

      req.logIn(user, async (loginErr) => {
        if (loginErr) {
          console.error("Login Error:", loginErr);
          return res.status(500).send("Login failed");
        }

        try {
          const stateStr = req.query.state as string;
          const state = JSON.parse(Buffer.from(stateStr, 'base64').toString());
          const discordId = state.discordId;
          const accessToken = user.accessToken;

          const youtube = google.youtube('v3');
          let isSubscribed = false;
          let pageToken = undefined;
          
          do {
              const response = await youtube.subscriptions.list({
                  access_token: accessToken,
                  part: ['snippet'],
                  mine: true,
                  maxResults: 50,
                  pageToken
              });
              
              const subs = response.data.items || [];
              const targetId = process.env.YOUTUBE_CHANNEL_ID;
              
              if (subs.some(sub => sub.snippet?.resourceId?.channelId === targetId)) {
                  isSubscribed = true;
                  break;
              }
              
              pageToken = response.data.nextPageToken;
          } while (pageToken);

          let dbUser = await storage.getUserByDiscordId(discordId);
          if (!dbUser) {
              dbUser = await storage.createUser({
                  discordId,
                  youtubeChannelId: user.profile.id,
                  isSubscribed
              });
          } else {
               dbUser = await storage.updateUser(discordId, {
                   isSubscribed
               });
          }
          
          if (isSubscribed) {
              const guildId = process.env.GUILD_ID;
              const roleId = process.env.VERIFIED_ROLE_ID;
              
              if (guildId && roleId) {
                  const guild = await client.guilds.fetch(guildId);
                  const member = await guild.members.fetch(discordId);
                  await member.roles.add(roleId);
                  const unverifiedRoleId = "1287746149029118034";
                  await member.roles.remove(unverifiedRoleId).catch(console.error);
                  
                  try {
                      await member.send({
                          embeds: [{
                              title: "Verification Successful!",
                              description: "You have been verified and the **Verified** role has been assigned. You now have full access to the server.",
                              color: 0x10b981,
                              fields: [
                                  { name: "Server", value: guild.name, inline: true },
                                  { name: "Method", value: "Google OAuth", inline: true }
                              ],
                              timestamp: new Date().toISOString(),
                              footer: { text: "FlogamingGG Verification Service" }
                          }]
                      });
                  } catch (e) {
                  }
              }
              
              res.send(`
                <!DOCTYPE html>
                <html>
                <head>
                  <title>Verification Successful</title>
                  <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                    .card { background-color: #1e293b; padding: 2rem; border-radius: 1rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; border: 1px solid #334155; }
                    .icon { font-size: 3rem; margin-bottom: 1rem; }
                    h1 { margin: 0 0 1rem; font-size: 1.5rem; color: #10b981; }
                    p { color: #94a3b8; line-height: 1.5; margin-bottom: 2rem; }
                    .button { background-color: #3b82f6; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; transition: background-color 0.2s; }
                    .button:hover { background-color: #2563eb; }
                  </style>
                </head>
                <body>
                  <div class="card">
                    <div class="icon">✅</div>
                    <h1>Verification Successful!</h1>
                    <p>Great news! We've verified your subscription to FlogamingGG. You now have the <b>Verified</b> role on Discord.</p>
                    <a href="#" class="button" onclick="window.close()">Close Window</a>
                  </div>
                </body>
                </html>
              `);
          } else {
               res.send(`
                <!DOCTYPE html>
                <html>
                <head>
                  <title>Verification Failed</title>
                  <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                    .card { background-color: #1e293b; padding: 2rem; border-radius: 1rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; border: 1px solid #334155; }
                    .icon { font-size: 3rem; margin-bottom: 1rem; }
                    h1 { margin: 0 0 1rem; font-size: 1.5rem; color: #ef4444; }
                    p { color: #94a3b8; line-height: 1.5; margin-bottom: 2rem; }
                    .button { background-color: #3b82f6; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; transition: background-color 0.2s; }
                    .button:hover { background-color: #2563eb; }
                  </style>
                </head>
                <body>
                  <div class="card">
                    <div class="icon">❌</div>
                    <h1>Verification Failed</h1>
                    <p>We couldn't find a subscription to FlogamingGG on your account. Please make sure you are subscribed and your subscriptions are set to public.</p>
                    <a href="https://www.youtube.com/@flogaminggg" target="_blank" class="button">Go to YouTube</a>
                  </div>
                </body>
                </html>
              `);
          }

        } catch (err) {
          console.error(err);
          res.status(500).send(`
            <!DOCTYPE html>
            <html>
            <head>
              <title>Verification Error</title>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                .card { background-color: #1e293b; padding: 2rem; border-radius: 1rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; border: 1px solid #334155; }
                .icon { font-size: 3rem; margin-bottom: 1rem; }
                h1 { margin: 0 0 1rem; font-size: 1.5rem; color: #f87171; }
                p { color: #94a3b8; line-height: 1.5; margin-bottom: 2rem; }
                .button { background-color: #3b82f6; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; transition: background-color 0.2s; display: inline-block; }
                .button:hover { background-color: #2563eb; }
              </style>
            </head>
            <body>
              <div class="card">
                <div class="icon">⚠️</div>
                <h1>Something went wrong</h1>
                <p>An unexpected error occurred during verification. This often happens if the link has expired or was already used. Please try starting the verification process again in Discord.</p>
                <a href="#" class="button" onclick="window.close()">Close and Try Again</a>
              </div>
            </body>
            </html>
          `);
        }
      });
    })(req, res, next);
  });

  app.get('/api/bot/status', async (req, res) => {
    let channels: any[] = [];
    if (client.isReady()) {
      const channelIds = [
        NOTIFICATION_CHANNEL_ID,
        WELCOME_CHANNEL_ID,
        STAFF_CHANNEL_ID
      ];
      
      for (const id of channelIds) {
        try {
          const chan = await client.channels.fetch(id);
          if (chan && chan.isTextBased()) {
            channels.push({
              id: chan.id,
              name: (chan as any).name,
              type: id === NOTIFICATION_CHANNEL_ID ? 'verification' : id === WELCOME_CHANNEL_ID ? 'welcome' : 'staff',
              status: 'active'
            });
          }
        } catch (e) {
          console.error(`Failed to fetch channel ${id}:`, e);
        }
      }
    }

    res.json({ 
      online: client.isReady(),
      guilds: client.guilds.cache.size,
      users: client.users.cache.size,
      channels
    });
  });

  app.get('/api/bot/logs', (req, res) => {
    res.json({ logs: logBuffer });
  });

  app.get('/api/stats', async (req, res) => {
    try {
      const VERIFIED_ROLE_ID = "1194335353381867541";
      const UNVERIFIED_ROLE_ID = "1287746149029118034";
      
      let verifiedCount = 0;
      let unverifiedCount = 0;
      let totalMembers = 0;
      
      if (client.isReady()) {
        const guild = client.guilds.cache.first();
        if (guild) {
          await guild.members.fetch();
          guild.members.cache.forEach(member => {
            if (member.user.bot) return;
            totalMembers++;
            const hasVerified = member.roles.cache.has(VERIFIED_ROLE_ID);
            const hasUnverified = member.roles.cache.has(UNVERIFIED_ROLE_ID);
            if (hasVerified && !hasUnverified) {
              verifiedCount++;
            } else {
              unverifiedCount++;
            }
          });
        }
      }
      
      res.json({
        totalUsers: totalMembers,
        verifiedUsers: verifiedCount,
        unverifiedUsers: unverifiedCount
      });
    } catch (e) {
      console.error("Stats Error:", e);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get('/api/verified-users', async (req, res) => {
    try {
      const VERIFIED_ROLE_ID = "1194335353381867541";
      const UNVERIFIED_ROLE_ID = "1287746149029118034";
      
      const verifiedUsers: any[] = [];
      
      if (client.isReady()) {
        const guild = client.guilds.cache.first();
        if (guild) {
          await guild.members.fetch();
          guild.members.cache.forEach(member => {
            if (member.user.bot) return;
            const hasVerified = member.roles.cache.has(VERIFIED_ROLE_ID);
            const hasUnverified = member.roles.cache.has(UNVERIFIED_ROLE_ID);
            if (hasVerified && !hasUnverified) {
              verifiedUsers.push({
                id: member.id,
                discordId: member.id,
                username: member.user.username,
                isSubscribed: true
              });
            }
          });
        }
      }
      
      res.json(verifiedUsers);
    } catch (e) {
      console.error("Verified Users Error:", e);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get('/api/settings', async (req, res) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings);
    } catch (e) {
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.patch('/api/settings', async (req, res) => {
    try {
      const updated = await storage.updateSettings(req.body);
      res.json(updated);
    } catch (e) {
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  if (process.env.DISCORD_TOKEN) {
      try {
        await client.login(process.env.DISCORD_TOKEN);
      } catch (e) {
        console.error("Failed to login bot:", e);
      }
  }

  return httpServer;
}
