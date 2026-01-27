import { Client, GatewayIntentBits, Partials, Events, ButtonBuilder, ActionRowBuilder, ButtonStyle, EmbedBuilder, TextChannel, ModalBuilder, TextInputBuilder, TextInputStyle, SlashCommandBuilder, REST, Routes } from "discord.js";
import { storage } from "./storage";
import { users } from "@shared/schema";
import { db } from "./db";
import { eq, sql } from "drizzle-orm";
import { google } from "googleapis";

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
const UNVERIFIED_ROLE_ID = "1287746149029118034";
const NOTIFICATION_CHANNEL_ID = "1396482587635224636";
const WELCOME_CHANNEL_ID = "1396482577769959504";
const STAFF_CHANNEL_ID = "1396482676269252638";
const TARGET_CHANNEL_HANDLE = "FlogamingGG";
const TARGET_CHANNEL_URL = "https://www.youtube.com/@flogaminggg";

client.once(Events.ClientReady, async (c) => {
  console.log(`Ready! Logged in as ${c.user.tag}`);
  
  // Register Slash Commands
  const commands = [
    new SlashCommandBuilder()
      .setName('verify')
      .setDescription('Verification commands')
      .addSubcommand(sub => sub.setName('manual').setDescription('Trigger manual verification flow'))
      .addSubcommand(sub => sub.setName('status').setDescription('Check your verification status'))
      .addSubcommand(sub => sub.setName('unlink').setDescription('Unverify yourself (removes verified role)'))
      .addSubcommand(sub => sub.setName('history').setDescription('Staff: Check a user\'s verification history').addUserOption(opt => opt.setName('user').setDescription('The user to check').setRequired(true)))
      .addSubcommand(sub => sub.setName('user').setDescription('Staff: Verify a user manually').addUserOption(opt => opt.setName('user').setDescription('The user to verify').setRequired(true))),
    new SlashCommandBuilder()
      .setName('streaks')
      .setDescription('View your chat streaks'),
    new SlashCommandBuilder()
      .setName('easteregg')
      .setDescription('A verified-only secret command')
  ].map(command => command.toJSON());

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN!);
  try {
    await rest.put(Routes.applicationCommands(c.user.id), { body: commands });
    console.log('Successfully registered slash commands.');
  } catch (error) {
    console.error(error);
  }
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
      .setTitle("FlogamingGG Verification")
      .setDescription(`Welcome! To access the full server and get your Verified role, please verify that you are subscribed to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}).\n\n**Automated Verification:** Click the button below to link your YouTube account.\n**Manual Verification:** If you prefer, click the manual button to upload a screenshot for staff review.\n\n*Warning: Automated verification will use your YouTube account to verify your subscription status.*`)
      .setThumbnail("https://www.youtube.com/s/desktop/28214371/img/favicon_144x144.png") // Generic YouTube icon
      .setFooter({ text: "Official FlogamingGG Verification System" })
      .setTimestamp();

    await targetChannel.send({ embeds: [embed], components: [row] });
    return "Verification message sent successfully!";
  } catch (error) {
    return `Error sending message: ${error}`;
  }
}

// Message Protection & Deployment Command
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  // Streak tracking
  const user = await storage.getUserByDiscordId(message.author.id);
  const now = new Date();
  const lastChat = user?.lastChatAt;
  
  let shouldUpdateStreak = false;
  let newStreak = (user?.chatStreak || 0);

  if (!lastChat) {
    shouldUpdateStreak = true;
    newStreak = 1;
  } else {
    const lastDate = new Date(lastChat).setHours(0, 0, 0, 0);
    const currentDate = new Date(now).setHours(0, 0, 0, 0);
    const diffDays = Math.floor((currentDate - lastDate) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      shouldUpdateStreak = true;
      newStreak += 1;
    } else if (diffDays > 1) {
      shouldUpdateStreak = true;
      newStreak = 1;
    }
  }

  if (shouldUpdateStreak || !user) {
    await db.update(users)
      .set({ 
        chatStreak: newStreak,
        lastChatAt: now
      })
      .where(eq(users.discordId, message.author.id))
      .catch(async () => {
        await storage.createUser({
          discordId: message.author.id,
          youtubeChannelId: null,
          isSubscribed: false,
          chatStreak: newStreak,
          lastChatAt: now
        });
      });
  } else {
    // Just update lastChatAt to keep it fresh within the same day
    await db.update(users)
      .set({ lastChatAt: now })
      .where(eq(users.discordId, message.author.id))
      .catch(() => {});
  }

  // Verification channel menu trigger
  if (message.channelId === NOTIFICATION_CHANNEL_ID && !message.author.bot) {
    // Role 1194332375212101703 is allowed to chat in the verification channel without triggering the menu
    if (message.member?.roles.cache.has("1194332375212101703")) return;

    // Create the verification menu components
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
      .setTitle("FlogamingGG Verification")
      .setDescription(`Welcome! To access the full server and get your Verified role, please verify that you are subscribed to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}).\n\n**Automated Verification:** Click the button below to link your YouTube account.\n**Manual Verification:** If you prefer, click the manual button to upload a screenshot for staff review.\n\n*Warning: Automated verification will use your YouTube account to verify your subscription status.*`)
      .setThumbnail("https://www.youtube.com/s/desktop/28214371/img/favicon_144x144.png")
      .setFooter({ text: "Official FlogamingGG Verification System" })
      .setTimestamp();

    // Send the EXACT SAME message as !pie publicly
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
      .setTitle("FlogamingGG Verification")
      .setDescription(`Welcome! To access the full server and get your Verified role, please verify that you are subscribed to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}).\n\n**Automated Verification:** Click the button below to link your YouTube account.\n**Manual Verification:** If you prefer, click the manual button to upload a screenshot for staff review.\n\n*Warning: Automated verification will use your YouTube account to verify your subscription status.*`)
      .setThumbnail("https://www.youtube.com/s/desktop/28214371/img/favicon_144x144.png")
      .setFooter({ text: "Official FlogamingGG Verification System" })
      .setTimestamp();

    await message.reply({ 
      embeds: [embed], 
      components: [row]
    }).catch(() => {});
    return;
  }

  if (message.content === "!pie" || message.content === "pie") {
    if (!message.member?.permissions.has("Administrator")) return;
    await sendVerificationMessage();
    const embed = new EmbedBuilder()
      .setColor(0x00FF00)
      .setTitle("System Update")
      .setDescription("Verification system has been deployed to the target channel.");
    await message.reply({ embeds: [embed] });
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isModalSubmit()) {
    const userId = interaction.customId.split("_")[2];
    const isApprove = interaction.customId.includes("approve");
    const reason = interaction.fields.getTextInputValue('reason');
    const member = await interaction.guild?.members.fetch(userId).catch(() => null);
    
    if (isApprove) {
      if (member) {
        await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
        await member.roles.remove(UNVERIFIED_ROLE_ID).catch(console.error);
        await storage.updateUser(userId, { isSubscribed: true, verifiedAt: new Date() });
        const dmEmbed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle("Verification Approved")
          .setDescription(`Your verification request has been approved.\n\n**Staff Reason:** ${reason}`)
          .setTimestamp();
        await member.send({ embeds: [dmEmbed] }).catch(() => {});
      }
      const successEmbed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle("Action Recorded")
        .setDescription(`Successfully approved <@${userId}> with reason: ${reason}`)
        .setTimestamp();
      await interaction.reply({ embeds: [successEmbed] });
    } else {
      if (member) {
        const dmEmbed = new EmbedBuilder()
          .setColor(0xFF0000)
          .setTitle("Verification Denied")
          .setDescription(`Your verification request was denied.\n\n**Staff Reason:** ${reason}`)
          .setTimestamp();
        await member.send({ embeds: [dmEmbed] }).catch(() => {});
      }
      const denyEmbed = new EmbedBuilder()
        .setColor(0xFF0000)
        .setTitle("Action Recorded")
        .setDescription(`Successfully denied <@${userId}> with reason: ${reason}`)
        .setTimestamp();
      await interaction.reply({ embeds: [denyEmbed] });
    }
    return;
  }

  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === 'verify') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'manual') {
        const embed = new EmbedBuilder()
          .setColor(0x3498DB)
          .setTitle("Manual Verification Process")
          .setDescription("To proceed with manual verification, please upload a screenshot clearly showing your subscription to **FlogamingGG**.\n\n**Instructions:**\n1. Take a screenshot of your YouTube 'Subscriptions' page or the channel page showing the 'Subscribed' button.\n2. Upload the image in this channel within the next 2 minutes.")
          .setFooter({ text: "Our staff will review your submission shortly." });
        
        await interaction.reply({ embeds: [embed], ephemeral: true });

        const filter = (m: any) => m.author.id === interaction.user.id && m.attachments.size > 0;
        const collector = interaction.channel?.createMessageCollector({ filter, time: 120000, max: 1 });

        collector?.on('collect', async (m) => {
          try {
            const staffChannel = await client.channels.fetch(STAFF_CHANNEL_ID) as TextChannel;
            if (!staffChannel) {
              const errorEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle("System Error")
                .setDescription("The staff verification channel could not be found. Please contact an administrator.");
              await interaction.followUp({ embeds: [errorEmbed], ephemeral: true });
              return;
            }

            const screenshot = m.attachments.first()!;
            if (screenshot.size < 5000) { 
               const lowResEmbed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle("Image Quality Very Low")
                .setDescription("The uploaded screenshot seems too small to be readable. Please provide a slightly clearer screenshot.");
              await interaction.followUp({ embeds: [lowResEmbed], ephemeral: true });
              return;
            }

            const approveButton = new ButtonBuilder()
              .setCustomId(`approve_${interaction.user.id}`)
              .setLabel("Approve")
              .setStyle(ButtonStyle.Success);

            const approveReasonButton = new ButtonBuilder()
              .setCustomId(`approve_reason_${interaction.user.id}`)
              .setLabel("Approve with Reason")
              .setStyle(ButtonStyle.Success);

            const denyButton = new ButtonBuilder()
              .setCustomId(`deny_${interaction.user.id}`)
              .setLabel("Deny")
              .setStyle(ButtonStyle.Danger);

            const denyReasonButton = new ButtonBuilder()
              .setCustomId(`deny_reason_${interaction.user.id}`)
              .setLabel("Deny with Reason")
              .setStyle(ButtonStyle.Danger);

            const row = new ActionRowBuilder<ButtonBuilder>().addComponents(approveButton, approveReasonButton, denyButton, denyReasonButton);

            const staffEmbed = new EmbedBuilder()
              .setColor(0xFFFF00)
              .setTitle("Manual Verification Request")
              .setAuthor({ name: m.author.tag, iconURL: m.author.displayAvatarURL() })
              .addFields(
                { name: "User", value: `<@${m.author.id}>`, inline: true },
                { name: "ID", value: m.author.id, inline: true },
                { name: "File Size", value: `${(screenshot.size / 1024).toFixed(2)} KB`, inline: true }
              )
              .setDescription("A user has submitted a screenshot for manual subscription verification.")
              .setImage(screenshot.url)
              .setTimestamp();

            await staffChannel.send({ embeds: [staffEmbed], components: [row] });
            
            const successEmbed = new EmbedBuilder()
              .setColor(0x00FF00)
              .setTitle("Submission Received")
              .setDescription("Your screenshot has been successfully submitted to our staff for review. You will receive a DM once a decision has been made.");
            
            await interaction.followUp({ embeds: [successEmbed], ephemeral: true });
            if (m.deletable) await m.delete().catch(() => {});
          } catch (error) {
            console.error(error);
            const errEmbed = new EmbedBuilder()
              .setColor(0xFF0000)
              .setTitle("Error")
              .setDescription("An unexpected error occurred while processing your request.");
            await interaction.followUp({ embeds: [errEmbed], ephemeral: true });
          }
        });

        collector?.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            const timeoutEmbed = new EmbedBuilder()
              .setColor(0xFFA500)
              .setTitle("Request Timed Out")
              .setDescription("You did not upload a screenshot in time. Please use the command again if you still wish to proceed.");
            interaction.followUp({ embeds: [timeoutEmbed], ephemeral: true }).catch(() => {});
          }
        });
      } else if (sub === 'status') {
        const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
        const hasVerifiedRole = member?.roles.cache.has(VERIFIED_ROLE_ID);
        
        const user = await storage.getUserByDiscordId(interaction.user.id);
        const isVerified = !!hasVerifiedRole || !!user?.isSubscribed;

        if (isVerified && !user?.isSubscribed) {
          await storage.updateUser(interaction.user.id, { isSubscribed: true, verifiedAt: new Date() });
        }

        const embed = new EmbedBuilder()
          .setColor(isVerified ? 0x00FF00 : 0xFF0000)
          .setTitle("Verification Status")
          .setDescription(isVerified ? "You are verified! Enjoy the server." : "You are not verified yet. Please use the verification channel to get started.")
          .setTimestamp();
        await interaction.reply({ embeds: [embed], flags: [64] });
      } else if (sub === 'unlink') {
        await storage.updateUser(interaction.user.id, { isSubscribed: false });
        const member = await interaction.guild?.members.fetch(interaction.user.id);
        if (member) await member.roles.remove(VERIFIED_ROLE_ID).catch(console.error);
        
        const embed = new EmbedBuilder()
          .setColor(0xFFA500)
          .setTitle("Account Unlinked")
          .setDescription("You have been unverified and your roles have been removed.")
          .setTimestamp();
        await interaction.reply({ embeds: [embed], flags: [64] });
      } else if (sub === 'history') {
        const target = interaction.options.getUser('user')!;
        let user = await storage.getUserByDiscordId(target.id);
        const member = await interaction.guild?.members.fetch(target.id).catch(() => null);
        const hasVerifiedRole = member?.roles.cache.has(VERIFIED_ROLE_ID);
        const isVerified = !!hasVerifiedRole || !!user?.isSubscribed;

        // Auto-sync if they have the role but aren't in DB or marked as subscribed
        if (isVerified && (!user || !user.isSubscribed)) {
          user = await storage.updateUser(target.id, { 
            isSubscribed: true, 
            verifiedAt: user?.verifiedAt || new Date() 
          });
          if (!user) {
            user = await storage.createUser({
              discordId: target.id,
              youtubeChannelId: null,
              isSubscribed: true,
              verifiedAt: new Date()
            });
          }
        }

        const embed = new EmbedBuilder()
          .setColor(0x3498DB)
          .setTitle("User Verification History")
          .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL() })
          .addFields(
            { name: "Status", value: isVerified ? "✅ Verified" : "❌ Unverified", inline: true },
            { name: "Verified At", value: user?.verifiedAt ? user.verifiedAt.toLocaleString() : "Never", inline: true },
            { name: "Chat Streak", value: `${user?.chatStreak || 0} days`, inline: true }
          )
          .setTimestamp();
        await interaction.reply({ embeds: [embed], flags: [64] });
      } else if (sub === 'user') {
        if (!interaction.memberPermissions?.has('Administrator')) return interaction.reply({ content: "Staff only.", flags: [64] });
        const target = interaction.options.getUser('user')!;
        await storage.updateUser(target.id, { isSubscribed: true, verifiedAt: new Date() });
        const targetMember = await interaction.guild?.members.fetch(target.id).catch(() => null);
        if (targetMember) {
          await targetMember.roles.add(VERIFIED_ROLE_ID).catch(console.error);
          await targetMember.roles.remove(UNVERIFIED_ROLE_ID).catch(console.error);
        }
        
        const embed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle("Staff Verification")
          .setDescription(`Successfully verified <@${target.id}> manually.`)
          .setTimestamp();
        await interaction.reply({ embeds: [embed], flags: [64] });
      }
    } else if (interaction.commandName === 'streaks') {
      const user = await storage.getUserByDiscordId(interaction.user.id);
      const embed = new EmbedBuilder()
        .setColor(0x9B59B6)
        .setTitle("Daily Chat Streak")
        .setDescription(`Your current daily chat streak is **${user?.chatStreak || 0}** days! Chat every day to keep it alive.`)
        .setTimestamp();
      await interaction.reply({ embeds: [embed], flags: [64] });
    } else if (interaction.commandName === 'easteregg') {
      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      if (!member?.roles.cache.has(VERIFIED_ROLE_ID)) return interaction.reply({ content: "Verified users only!", flags: [64] });
      await interaction.reply({ content: "🥧 You found the secret pie! (Verified Easter Egg)", flags: [64] });
    }
    return;
  }

  if (!interaction.isButton()) return;

  if (interaction.customId === "trigger_verification_menu") {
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
      .setTitle("FlogamingGG Verification")
      .setDescription(`Welcome! To access the full server and get your Verified role, please verify that you are subscribed to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}).\n\n**Automated Verification:** Click the button below to link your YouTube account.\n**Manual Verification:** If you prefer, click the manual button to upload a screenshot for staff review.\n\n*Warning: Automated verification will use your YouTube account to verify your subscription status.*`)
      .setThumbnail("https://www.youtube.com/s/desktop/28214371/img/favicon_144x144.png")
      .setFooter({ text: "Official FlogamingGG Verification System" })
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
      components: [row],
      ephemeral: true
    });
    return;
  }

  if (interaction.customId === "check_subscription") {
    const user = await storage.getUserByDiscordId(interaction.user.id);
    
    if (user && user.isSubscribed) {
      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      if (member) {
         await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
         await member.roles.remove(UNVERIFIED_ROLE_ID).catch(console.error);
      }
      const embed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle("Success")
        .setDescription("You are already verified! Your role has been synchronized.");
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }

    const host = process.env.REPLIT_DEV_DOMAIN || process.env.REPLIT_DOMAINS?.split(',')[0] || `${process.env.REPL_ID}.id.replit.app`;
    const authUrl = `https://${host}/api/auth/youtube?discordId=${interaction.user.id}`;

    const workaroundButton = new ButtonBuilder()
      .setCustomId("workaround_verify")
      .setLabel("Alternative Verification")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(workaroundButton);

    const embed = new EmbedBuilder()
      .setColor(0xFFA500)
      .setTitle("Account Linking")
      .setDescription(`To verify your subscription to [${TARGET_CHANNEL_HANDLE}](${TARGET_CHANNEL_URL}), please connect your YouTube account.\n\n[Click here to Login with YouTube](${authUrl})\n\n**⚠️ Note:** You may see a "Google hasn't verified this app" warning. This is expected as the bot is in development. Click **"Advanced"** and then **"Go to flogaming-bot (unsafe)"** to proceed.\n\n**Workaround:** If the link above does not work for you, click the button below to use an alternative method.`)
      .setFooter({ text: "FlogamingGG Verification System" });

    await interaction.reply({ 
        embeds: [embed],
        components: [row],
        ephemeral: true 
    });
  } else if (interaction.customId === "workaround_verify") {
    const workaroundEmbed = new EmbedBuilder()
      .setColor(0x3498DB)
      .setTitle("Alternative Verification")
      .setDescription("Since the automated link didn't work, please follow these steps:\n\n1. Subscribe to [FlogamingGG](https://www.youtube.com/@flogaminggg) if you haven't already.\n2. Ensure your subscriptions are **Public** in your YouTube privacy settings.\n3. Type your **YouTube Channel Handle** (e.g., @YourName) in this channel now.")
      .setFooter({ text: "The bot will attempt to find your subscription publicly." });

    await interaction.reply({ embeds: [workaroundEmbed], ephemeral: true });

    const workaroundFilter = (m: any) => m.author.id === interaction.user.id;
    const workaroundCollector = interaction.channel?.createMessageCollector({ filter: workaroundFilter, time: 60000, max: 1 });

    workaroundCollector?.on('collect', async (m) => {
      const handle = m.content.trim();
      if (!handle.startsWith('@')) {
        await interaction.followUp({ content: "Please provide a handle starting with @", ephemeral: true });
        return;
      }

      await interaction.followUp({ content: "Searching for your subscription... this may take a moment.", ephemeral: true });

      try {
        const youtube = google.youtube('v3');
        const searchRes = await youtube.search.list({
          key: process.env.YOUTUBE_API_KEY,
          q: handle,
          type: ['channel'],
          part: ['snippet'],
          maxResults: 1
        });

        const channelId = searchRes.data.items?.[0]?.id?.channelId;
        if (!channelId) {
          await interaction.followUp({ content: "Could not find a YouTube channel with that handle.", ephemeral: true });
          return;
        }

        const subRes = await youtube.subscriptions.list({
          key: process.env.YOUTUBE_API_KEY,
          channelId: channelId,
          forChannelId: process.env.YOUTUBE_CHANNEL_ID,
          part: ['snippet']
        });

        if (subRes.data.items && subRes.data.items.length > 0) {
          const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
          if (member) {
            await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
            await member.roles.remove(UNVERIFIED_ROLE_ID).catch(console.error);
            await storage.updateUser(interaction.user.id, { isSubscribed: true, verifiedAt: new Date() });
            await interaction.followUp({ content: "Verification successful! You have been granted the Verified role.", ephemeral: true });
          }
        } else {
          await interaction.followUp({ content: "Could not verify your subscription. Make sure your subscriptions are public and you are actually subscribed.", ephemeral: true });
        }
      } catch (err) {
        console.error(err);
        await interaction.followUp({ content: "An error occurred while checking your subscription.", ephemeral: true });
      }
      if (m.deletable) await m.delete().catch(() => {});
    });
  } else if (interaction.customId === "manual_verify") {
    const manualEmbed = new EmbedBuilder()
      .setColor(0x3498DB)
      .setTitle("Manual Verification Process")
      .setDescription("To proceed with manual verification, please upload a screenshot clearly showing your subscription to **FlogamingGG**.\n\n**Instructions:**\n1. Take a screenshot of your YouTube 'Subscriptions' page or the channel page showing the 'Subscribed' button.\n2. Upload the image in this channel within the next 2 minutes.")
      .setFooter({ text: "Our staff will review your submission shortly." });
    
    await interaction.reply({ embeds: [manualEmbed], ephemeral: true });

    const manualFilter = (m: any) => m.author.id === interaction.user.id && m.attachments.size > 0;
    const manualCollector = interaction.channel?.createMessageCollector({ filter: manualFilter, time: 120000, max: 1 });

    manualCollector?.on('collect', async (m) => {
      try {
        const staffChannel = await client.channels.fetch(STAFF_CHANNEL_ID) as TextChannel;
        if (!staffChannel) {
          const errorEmbed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle("System Error")
            .setDescription("The staff verification channel could not be found. Please contact an administrator.");
          await interaction.followUp({ embeds: [errorEmbed], ephemeral: true });
          return;
        }

        const screenshot = m.attachments.first()!;
        if (screenshot.size < 5000) { 
           const lowResEmbed = new EmbedBuilder()
            .setColor(0xFF0000)
            .setTitle("Image Quality Very Low")
            .setDescription("The uploaded screenshot seems too small to be readable. Please provide a slightly clearer screenshot.");
          await interaction.followUp({ embeds: [lowResEmbed], ephemeral: true });
          return;
        }

        const approveButton = new ButtonBuilder()
          .setCustomId(`approve_${interaction.user.id}`)
          .setLabel("Approve")
          .setStyle(ButtonStyle.Success);

        const approveReasonButton = new ButtonBuilder()
          .setCustomId(`approve_reason_${interaction.user.id}`)
          .setLabel("Approve with Reason")
          .setStyle(ButtonStyle.Success);

        const denyButton = new ButtonBuilder()
          .setCustomId(`deny_${interaction.user.id}`)
          .setLabel("Deny")
          .setStyle(ButtonStyle.Danger);

        const denyReasonButton = new ButtonBuilder()
          .setCustomId(`deny_reason_${interaction.user.id}`)
          .setLabel("Deny with Reason")
          .setStyle(ButtonStyle.Danger);

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(approveButton, approveReasonButton, denyButton, denyReasonButton);

        const staffEmbed = new EmbedBuilder()
          .setColor(0xFFFF00)
          .setTitle("Manual Verification Request")
          .setAuthor({ name: m.author.tag, iconURL: m.author.displayAvatarURL() })
          .addFields(
            { name: "User", value: `<@${m.author.id}>`, inline: true },
            { name: "ID", value: m.author.id, inline: true },
            { name: "File Size", value: `${(screenshot.size / 1024).toFixed(2)} KB`, inline: true }
          )
          .setDescription("A user has submitted a screenshot for manual subscription verification.")
          .setImage(screenshot.url)
          .setTimestamp();

        await staffChannel.send({ embeds: [staffEmbed], components: [row] });
        
        const successEmbed = new EmbedBuilder()
          .setColor(0x00FF00)
          .setTitle("Submission Received")
          .setDescription("Your screenshot has been successfully submitted to our staff for review. You will receive a DM once a decision has been made.");
        
        await interaction.followUp({ embeds: [successEmbed], ephemeral: true });
        if (m.deletable) await m.delete().catch(() => {});
      } catch (error) {
        console.error(error);
        const errEmbed = new EmbedBuilder()
          .setColor(0xFF0000)
          .setTitle("Error")
          .setDescription("An unexpected error occurred while processing your request.");
        await interaction.followUp({ embeds: [errEmbed], ephemeral: true });
      }
    });

    manualCollector?.on('end', (collected, reason) => {
      if (reason === 'time' && collected.size === 0) {
        const timeoutEmbed = new EmbedBuilder()
          .setColor(0xFFA500)
          .setTitle("Request Timed Out")
          .setDescription("You did not upload a screenshot in time. Please click the Manual Verification button again if you still wish to proceed.");
        interaction.followUp({ embeds: [timeoutEmbed], ephemeral: true }).catch(() => {});
      }
    });
  } else if (interaction.customId.startsWith("approve_reason_")) {
    const userId = interaction.customId.split("_")[2];
    const modal = new ModalBuilder()
      .setCustomId(`modal_approve_${userId}`)
      .setTitle('Approval Reason');
    const reasonInput = new TextInputBuilder()
      .setCustomId('reason')
      .setLabel("Reason for approval")
      .setStyle(TextInputStyle.Paragraph);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
    await interaction.showModal(modal);
  } else if (interaction.customId.startsWith("deny_reason_")) {
    const userId = interaction.customId.split("_")[2];
    const modal = new ModalBuilder()
      .setCustomId(`modal_deny_${userId}`)
      .setTitle('Denial Reason');
    const reasonInput = new TextInputBuilder()
      .setCustomId('reason')
      .setLabel("Reason for denial")
      .setStyle(TextInputStyle.Paragraph);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
    await interaction.showModal(modal);
  } else if (interaction.customId.startsWith("approve_")) {
    const userId = interaction.customId.split("_")[1];
    const member = await interaction.guild?.members.fetch(userId).catch(() => null);
    if (member) {
      await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
      await member.roles.remove(UNVERIFIED_ROLE_ID).catch(console.error);
      await storage.updateUser(userId, { isSubscribed: true, verifiedAt: new Date() });
      const updateEmbed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle("Request Approved")
        .setDescription(`Member <@${userId}> has been verified by <@${interaction.user.id}>.`);
      await interaction.update({ embeds: [updateEmbed], components: [] });
      
      const dmEmbed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setTitle("Verified!")
        .setDescription("Your manual verification request has been approved! You now have the Verified role in FlogamingGG.");
      await member.send({ embeds: [dmEmbed] }).catch(() => {});
    }
  } else if (interaction.customId.startsWith("deny_")) {
    const userId = interaction.customId.split("_")[1];
    const member = await interaction.guild?.members.fetch(userId).catch(() => null);
    const updateEmbed = new EmbedBuilder()
      .setColor(0xFF0000)
      .setTitle("Request Denied")
      .setDescription(`Manual verification for <@${userId}> was denied by <@${interaction.user.id}>.`);
    await interaction.update({ embeds: [updateEmbed], components: [] });
    
    if (member) {
      const dmEmbed = new EmbedBuilder()
        .setColor(0xFF0000)
        .setTitle("Verification Denied")
        .setDescription("Your manual verification request was denied. Please ensure your screenshot clearly shows your subscription status.");
      await member.send({ embeds: [dmEmbed] }).catch(() => {});
    }
  }
});

// Guild Member Add
client.on(Events.GuildMemberAdd, async (member) => {
  const user = await storage.getUserByDiscordId(member.id);
  if (user && user.isSubscribed) {
    await member.roles.add(VERIFIED_ROLE_ID).catch(console.error);
  } else {
    const welcomeEmbed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle("Subscription Verification Required")
      .setDescription(`Welcome to FlogamingGG!\nHello <@${member.id}>! To access the full server, please verify that you are subscribed to our YouTube channel.\n\nYou can find the verification instructions in the <#${NOTIFICATION_CHANNEL_ID}> channel.`)
      .setThumbnail(member.user.displayAvatarURL());
    
    const channel = await client.channels.fetch(WELCOME_CHANNEL_ID) as TextChannel;
    if (channel) {
      await channel.send({ content: `<@${member.id}>`, embeds: [welcomeEmbed] });
    }
  }
});
