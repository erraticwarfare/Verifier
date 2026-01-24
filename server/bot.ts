import { Client, GatewayIntentBits, Partials, Events, ButtonBuilder, ActionRowBuilder, ButtonStyle, EmbedBuilder, TextChannel } from "discord.js";
import { storage } from "./storage";

if (!process.env.DISCORD_TOKEN) {
  console.warn("DISCORD_TOKEN is not set. Bot will not start.");
}

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel],
});

const VERIFIED_ROLE_ID = "1194335353381867541";
const NOTIFICATION_CHANNEL_ID = "1396482587635224636";
const TARGET_YOUTUBE_CHANNEL_ID = "UC..."; // We need to resolve @flogaminggg to an ID. 
// @flogaminggg -> UC... (User needs to provide this or we resolve it)
// For now I'll use a placeholder or ask user to set it.
const TARGET_CHANNEL_HANDLE = "@flogaminggg";

client.once(Events.ClientReady, (c) => {
  console.log(`Ready! Logged in as ${c.user.tag}`);
});

export async function sendVerificationMessage(): Promise<string> {
  if (!client.isReady()) {
    return "Bot is not ready yet.";
  }
  
  try {
    const targetChannel = await client.channels.fetch(NOTIFICATION_CHANNEL_ID) as TextChannel;
    if (!targetChannel) {
      return "Could not find notification channel.";
    }

    const verifyButton = new ButtonBuilder()
      .setCustomId("check_subscription")
      .setLabel("Verify Subscription")
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(verifyButton);

    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle("Verification Required")
      .setDescription(`Please verify that you are subscribed to ${TARGET_CHANNEL_HANDLE} to get the Verified role.`);

    await targetChannel.send({ embeds: [embed], components: [row] });
    return "Verification message sent successfully!";
  } catch (error) {
    return `Error sending message: ${error}`;
  }
}

// "pie" command
client.on(Events.MessageCreate, async (message) => {
  if (message.content === "!pie" || message.content === "pie") {
    // "send a message ... to the same channel with a button"
    
    // Check if message is in the notification channel? Or just same channel? 
    // "send a message (when I type "pie" in shell) to the same channel"
    // I'll assume "same channel" means where the command was typed.
    // BUT "send a message ... to 1396482587635224636"
    // So !pie -> send to 1396482587635224636
    
    const targetChannel = await client.channels.fetch(NOTIFICATION_CHANNEL_ID) as TextChannel;
    if (!targetChannel) {
      message.reply("Could not find notification channel.");
      return;
    }

    const verifyButton = new ButtonBuilder()
      .setCustomId("check_subscription")
      .setLabel("Verify Subscription")
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(verifyButton);

    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle("Verification Required")
      .setDescription(`Please verify that you are subscribed to ${TARGET_CHANNEL_HANDLE} to get the Verified role.`);

    await targetChannel.send({ embeds: [embed], components: [row] });
    // message.reply("Verification message sent.");
  }
});

// Button Interaction
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return;

  if (interaction.customId === "check_subscription") {
    // 1. Check if we already know they are subscribed (DB)
    const user = await storage.getUserByDiscordId(interaction.user.id);
    
    if (user && user.isSubscribed) {
      // Already verified
       // Grant role just in case
      const member = await interaction.guild?.members.fetch(interaction.user.id);
      if (member) {
         await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
      }
      await interaction.reply({ content: "You are already verified!", ephemeral: true });
      return;
    }

    // 2. If not, we need them to auth with YouTube.
    // We'll send an ephemeral message with a link to our web server's auth route.
    // passing the interaction ID or user ID to state.
    
    // We need the public URL of the replit instance.
    // REPL_SLUG and REPL_OWNER are usually available.
    const replitUrl = `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`; 
    // Or better, just use the request host if we were in express, but here we are in bot.
    // We'll trust the user to have a working domain.
    // Actually, Replit apps have a specific URL format.
    
    const authUrl = `${replitUrl}/api/auth/youtube?discordId=${interaction.user.id}`;

    const embed = new EmbedBuilder()
      .setColor(0xFFA500)
      .setTitle("Link YouTube Account")
      .setDescription(`Click the link below to verify your subscription to ${TARGET_CHANNEL_HANDLE}.\n\n[Login with YouTube](${authUrl})`);

    await interaction.reply({ 
        embeds: [embed],
        ephemeral: true 
    });
  }
});

// Guild Member Add
client.on(Events.GuildMemberAdd, async (member) => {
  // "tracks if the user that joins is subscribed"
  // If we have them in DB, give role.
  const user = await storage.getUserByDiscordId(member.id);
  if (user && user.isSubscribed) {
    await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
  } else {
     // Optional: DM them? prompt didn't strictly say DM, but "tracks if...".
     // If we don't know, we can't do much until they verify.
  }
});
