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
const STAFF_CHANNEL_ID = "1396482676269252638";
const TARGET_CHANNEL_HANDLE = "FlogamingGG";
const TARGET_CHANNEL_URL = "https://www.youtube.com/@flogaminggg";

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

    const manualButton = new ButtonBuilder()
      .setCustomId("manual_verify")
      .setLabel("Manual Verification")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(verifyButton, manualButton);

    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle("Verification Required")
      .setDescription(`Please verify that you are subscribed to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}) to get the Verified role.\n\n**Warning:** This will use your YouTube account to verify your subscription status.`);

    await targetChannel.send({ embeds: [embed], components: [row] });
    return "Verification message sent successfully!";
  } catch (error) {
    return `Error sending message: ${error}`;
  }
}

// "pie" command
client.on(Events.MessageCreate, async (message) => {
  if (message.content === "!pie" || message.content === "pie") {
    await sendVerificationMessage();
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
    
    const authUrl = `https://${process.env.REPL_ID}.id.repl.co/api/auth/youtube?discordId=${interaction.user.id}`;

    const embed = new EmbedBuilder()
      .setColor(0xFFA500)
      .setTitle("Link YouTube Account")
      .setDescription(`Click the link below to verify your subscription to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}).\n\n[Login with YouTube](${authUrl})\n\n**Warning:** This will use your YouTube account to verify your subscription status.`);

    await interaction.reply({ 
        embeds: [embed],
        ephemeral: true 
    });
  } else if (interaction.customId === "manual_verify") {
    try {
      const staffChannel = await client.channels.fetch(STAFF_CHANNEL_ID) as TextChannel;
      if (!staffChannel) {
        return interaction.reply({ content: "Could not find staff channel.", ephemeral: true });
      }

      const approveButton = new ButtonBuilder()
        .setCustomId(`approve_${interaction.user.id}`)
        .setLabel("Yes")
        .setStyle(ButtonStyle.Success);

      const denyButton = new ButtonBuilder()
        .setCustomId(`deny_${interaction.user.id}`)
        .setLabel("No")
        .setStyle(ButtonStyle.Danger);

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(approveButton, denyButton);

      const embed = new EmbedBuilder()
        .setColor(0xFFFF00)
        .setTitle("Manual Verification Request")
        .setDescription(`User ${interaction.user.tag} (${interaction.user.id}) is requesting manual verification. Should they be verified?`);

      await staffChannel.send({ embeds: [embed], components: [row] });
      await interaction.reply({ content: "Manual verification request sent to staff.", ephemeral: true });
    } catch (error) {
      console.error(error);
      await interaction.reply({ content: "Error sending manual verification request.", ephemeral: true });
    }
  } else if (interaction.customId.startsWith("approve_")) {
    const userId = interaction.customId.split("_")[1];
    const member = await interaction.guild?.members.fetch(userId);
    if (member) {
      await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
      await interaction.update({ content: `User ${member.user.tag} has been approved.`, components: [], embeds: [] });
      try {
        await member.send("Your manual verification has been approved!");
      } catch (e) {}
    } else {
      await interaction.reply({ content: "Member not found.", ephemeral: true });
    }
  } else if (interaction.customId.startsWith("deny_")) {
    const userId = interaction.customId.split("_")[1];
    const member = await interaction.guild?.members.fetch(userId);
    await interaction.update({ content: `User ${member?.user.tag || userId} has been denied.`, components: [], embeds: [] });
    if (member) {
      try {
        await member.send("Your manual verification request was denied.");
      } catch (e) {}
    }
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
