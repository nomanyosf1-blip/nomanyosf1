import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import { 
  Client, 
  GatewayIntentBits, 
  Events, 
  REST, 
  Routes, 
  SlashCommandBuilder,
  TextChannel,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType
} from "discord.js";
import { 
  joinVoiceChannel, 
  createAudioPlayer, 
  createAudioResource, 
  AudioPlayerStatus,
  VoiceConnectionStatus,
  getVoiceConnection,
  NoSubscriberBehavior,
  StreamType,
  entersState
} from "@discordjs/voice";
import * as googleTTS from 'google-tts-api';
import fs from 'fs';
import { SupportTicket } from "./src/types";

const PORT = 3000;
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.get("/health", (req, res) => {
  res.send("Server is alive");
});

// --- Persistence Layer ---
const CONFIG_PATH = path.join(process.cwd(), 'config.json');
let botConfig = {
  token: process.env.DISCORD_TOKEN || '',
  clientId: process.env.DISCORD_CLIENT_ID || '',
  guildId: process.env.DISCORD_GUILD_ID || '',
  voiceChannelId: process.env.VOICE_WAITING_CHANNEL_ID || '',
  logChannelId: process.env.DISCORD_LOG_CHANNEL_ID || '',
  staffRoleId: process.env.STAFF_ROLE_ID || '',
  statusLogChannelId: process.env.SUPPORT_STATUS_LOG_CHANNEL_ID || '',
  supportCategoryId: process.env.SUPPORT_CATEGORY_ID || '',
  resolvedVoiceChannelId: process.env.RESOLVED_VOICE_CHANNEL_ID || '',
  privateAlertChannelId: process.env.PRIVATE_ALERT_CHANNEL_ID || '',
  statusOpenImage: process.env.STATUS_OPEN_IMAGE || 'https://raw.githubusercontent.com/username/repo/main/open.png',
  statusClosedImage: process.env.STATUS_CLOSED_IMAGE || 'https://raw.githubusercontent.com/username/repo/main/closed.png',
  cooldown: 30
};

function loadConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      const data = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      botConfig = { ...botConfig, ...data };
    } catch (e) {
      console.error('Error loading config:', e);
    }
  }
}

function saveConfig() {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(botConfig, null, 2));
}

loadConfig();

// In-memory store for demo
let tickets: SupportTicket[] = [];

// --- Discord Bot Setup ---
let IS_SUPPORT_OPEN = true;
const userLastTicketTime = new Map<string, number>();
let discordClient: Client | null = null;
const audioPlayer = createAudioPlayer({
  behaviors: {
    noSubscriber: NoSubscriberBehavior.Play,
  },
});

async function sendSupportEmbed(user: any, ticketId: string, channelId: string | undefined = botConfig.logChannelId) {
  if (!discordClient || !channelId) return;
  const channel = discordClient.channels.cache.get(channelId) as TextChannel;
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle('🚨 | طلب دعم صوتي جديد!')
    .setDescription(`العضو <@${user.id}> ينتظر المساعدة.`)
    .addFields(
      { name: '⌛ | وقت الطلب : رقم التذكرة', value: `\`${ticketId}\` | <t:${Math.floor(Date.now() / 1000)}:t>`, inline: false },
      { name: '🚦 | الحالة', value: '⌛ | في الانتظار', inline: false }
    )
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`claim:${ticketId}`)
        .setLabel('اقبل الطلب')
        .setEmoji('🤝')
        .setStyle(ButtonStyle.Success),
    );

  await channel.send({ embeds: [embed], components: [row] });
}

async function sendAdminControlPanel(channelId: string) {
  if (!discordClient) return;
  const channel = discordClient.channels.cache.get(channelId) as TextChannel;
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setTitle('⚙️ لوحة التحكم في حالة الدعم')
    .setDescription(`الحالة الحالية: **${IS_SUPPORT_OPEN ? '🟢 مفتوح' : '🔴 مغلق'}**\n\nإضغط على الأزرار أدناه لتغيير حالة استقبال طلبات الدعم.`)
    .setColor(IS_SUPPORT_OPEN ? 0x2ECC71 : 0xE74C3C)
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('status:open')
        .setLabel('فتح الدعم')
        .setEmoji('🔓')
        .setStyle(ButtonStyle.Success)
        .setDisabled(IS_SUPPORT_OPEN),
      new ButtonBuilder()
        .setCustomId('status:close')
        .setLabel('إغلاق الدعم')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!IS_SUPPORT_OPEN),
    );

  await channel.send({ embeds: [embed], components: [row] });
}

async function playWelcomeMessage(channelId: string, guildId: string, username: string) {
  try {
    // Generate TTS URL for welcoming the user in Arabic
    const text = `أهلاً بك يا ${username}، بانتظار الدعم الفني، يرجى الانتظار`;
    const url = googleTTS.getAudioUrl(text, {
      lang: 'ar',
      slow: false,
      host: 'https://translate.google.com',
    });

    const resource = createAudioResource(url, {
      inputType: StreamType.Arbitrary,
    });

    audioPlayer.play(resource);

    const connection = joinVoiceChannel({
      channelId: channelId,
      guildId: guildId,
      adapterCreator: (discordClient?.guilds.cache.get(guildId) as any).voiceAdapterCreator,
    });

    connection.subscribe(audioPlayer);
  } catch (error) {
    console.error('Error playing welcome message:', error);
  }
}

async function ensureBotInVoice() {
  if (!discordClient || !botConfig.voiceChannelId || !botConfig.guildId) return;

  const guild = discordClient.guilds.cache.get(botConfig.guildId);
  if (!guild) return;

  const connection = getVoiceConnection(botConfig.guildId);
  if (!connection || connection.state.status === VoiceConnectionStatus.Disconnected) {
    console.log('Bot joining voice channel...');
    const voiceConnection = joinVoiceChannel({
      channelId: botConfig.voiceChannelId,
      guildId: botConfig.guildId,
      adapterCreator: (guild as any).voiceAdapterCreator,
    });

    voiceConnection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(voiceConnection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(voiceConnection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
        // Seems to be reconnecting to a new channel - ignore
      } catch (error) {
        // Seems to be a real disconnect which should not be ignored
        voiceConnection.destroy();
        setTimeout(() => ensureBotInVoice(), 5000);
      }
    });
  }
}

// setupDiscordBot follows...
async function setupDiscordBot(tokenToUse?: string) {
  const token = tokenToUse || botConfig.token;
  if (!token) {
    console.warn("No token provided. Bot disabled.");
    return { success: false, error: "لم يتم توفير توكن البوت." };
  }

  // Clear existing client if any
  if (discordClient) {
    try { discordClient.destroy(); } catch (e) {}
  }

  const intentsWithPrivileged = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMembers
  ];

  const intentsMinimal = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  ];

  async function tryLogin(intents: GatewayIntentBits[]) {
    const client = new Client({ intents });
    
    client.once(Events.ClientReady, (readyClient) => {
      console.log(`Ready! Logged in as ${readyClient.user.tag}`);
      setTimeout(() => ensureBotInVoice(), 2000);
    });

    client.on(Events.VoiceStateUpdate, (oldState, newState) => {
      if (!botConfig.voiceChannelId || !botConfig.guildId) return;
  
      const userId = newState.member?.id;
      const user = newState.member?.user;
      if (!userId || !user || user.bot) return;
  
      // User joined the waiting room
      if (newState.channelId === botConfig.voiceChannelId && oldState.channelId !== botConfig.voiceChannelId) {
        console.log(`${user.username} joined waiting room.`);
        
        if (!IS_SUPPORT_OPEN) {
          user.send('⚠️ نعتذر، قسم الدعم مغلق حالياً. يرجى المحاولة في وقت لاحق.').catch(() => {});
          return;
        }
  
        const lastTime = userLastTicketTime.get(userId) || 0;
        const now = Date.now();
        if (now - lastTime < botConfig.cooldown * 1000) {
          const remaining = Math.ceil((botConfig.cooldown * 1000 - (now - lastTime)) / 1000);
          user.send(`⚠️ يرجى الانتظار **${remaining}** ثانية قبل فتح تذكرة جديدة.`).catch(() => {});
          return;
        }
        userLastTicketTime.set(userId, now);
  
        const ticketId = `voice-${userId}-${Date.now().toString(36)}`; 
        const ticket: SupportTicket = {
          id: ticketId,
          userId,
          username: user.username,
          channelId: newState.channelId,
          subject: 'Joined Voice Waiting Room',
          status: 'waiting',
          type: 'voice',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        
        tickets.push(ticket);
        io.emit('ticketCreated', ticket);
        sendSupportEmbed(user, ticket.id);
  
        const dmEmbed = new EmbedBuilder()
          .setColor(0xFFA500)
          .setTitle('🚨 | تأكيد طلب الدعم')
          .setDescription(`مرحباً بك <@${user.id}>، لقد تم استلام طلبك وبانتظار الموظف.\nنشكرك على صبرك.`)
          .setTimestamp();
  
        const dmRow = new ActionRowBuilder<ButtonBuilder>()
          .addComponents(
            new ButtonBuilder()
              .setCustomId(`notify:${ticket.id}`)
              .setLabel('تنبيه الإدارة')
              .setEmoji('🔔')
              .setStyle(ButtonStyle.Primary),
          );
  
        user.send({ embeds: [dmEmbed], components: [dmRow] }).catch(() => {});
        playWelcomeMessage(botConfig.voiceChannelId, botConfig.guildId, user.username);
      }
  
      if (oldState.channelId === botConfig.voiceChannelId && newState.channelId !== botConfig.voiceChannelId) {
        tickets.forEach(t => {
          if (t.userId === userId && t.type === 'voice' && t.status === 'waiting') {
            t.status = 'resolved';
            t.updatedAt = Date.now();
            io.emit('ticketUpdated', t);
          }
        });
      }
    });
  
    client.on(Events.InteractionCreate, async (interaction) => {
      if (interaction.isButton()) {
        const [action, targetId] = interaction.customId.split(':');
  
        if (action === 'status') {
          IS_SUPPORT_OPEN = (targetId === 'open');
          
          if (botConfig.statusLogChannelId) {
            const logChannel = client.channels.cache.get(botConfig.statusLogChannelId) as TextChannel;
            if (logChannel) {
              const statusEmbed = new EmbedBuilder()
                .setTitle(IS_SUPPORT_OPEN ? '✅ تم فتح الدعم الفني' : '❌ تم إغلاق الدعم الفني')
                .setDescription(IS_SUPPORT_OPEN ? 'يمكن للأعضاء الآن طلب الدعم الصوتي.' : 'تم إيقاف استقبال الطلبات حالياً.')
                .setImage(IS_SUPPORT_OPEN ? botConfig.statusOpenImage : botConfig.statusClosedImage)
                .setColor(IS_SUPPORT_OPEN ? 0x2ECC71 : 0xE74C3C)
                .setTimestamp();
              await logChannel.send({ embeds: [statusEmbed] }).catch(() => {});
            }
          }
  
          const embed = new EmbedBuilder()
            .setTitle('⚙️ لوحة التحكم في حالة الدعم')
            .setDescription(`الحالة الحالية: **${IS_SUPPORT_OPEN ? '🟢 مفتوح' : '🔴 مغلق'}**\n\nإضغط على الأزرار أدناه لتغيير حالة استقبال طلبات الدعم.`)
            .setColor(IS_SUPPORT_OPEN ? 0x2ECC71 : 0xE74C3C)
            .setTimestamp();
          const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
              new ButtonBuilder().setCustomId('status:open').setLabel('فتح الدعم').setEmoji('🔓').setStyle(ButtonStyle.Success).setDisabled(IS_SUPPORT_OPEN),
              new ButtonBuilder().setCustomId('status:close').setLabel('إغلاق الدعم').setEmoji('🔒').setStyle(ButtonStyle.Danger).setDisabled(!IS_SUPPORT_OPEN),
            );
          return await interaction.update({ embeds: [embed], components: [row] });
        }
  
        const ticketId = targetId;
        const ticket = tickets.find(t => t.id === ticketId);
        if (!ticket) return interaction.reply({ content: '❌ انتهت صلاحية هذه الجلسة.', ephemeral: true });
  
        if (action === 'notify') {
          const targetChannel = botConfig.privateAlertChannelId || botConfig.logChannelId;
          await sendSupportEmbed(interaction.user, ticket.id, targetChannel);
          return interaction.reply({ content: '✅ تم تنبيه الإدارة بنجاح!', ephemeral: true });
        }
  
        if (action === 'claim') {
          if (ticket.status !== 'waiting') return interaction.reply({ content: 'تم قبول هذا الطلب بالفعل.', ephemeral: true });
  
          const guild = await client.guilds.fetch(botConfig.guildId);
          const staffMember = await guild?.members.fetch(interaction.user.id);
          const staffVoiceChannel = staffMember?.voice.channel;
  
          if (!staffVoiceChannel) return interaction.reply({ content: '❌ يجب أن تكون في قناة صوتية.', ephemeral: true });
          
          if (botConfig.supportCategoryId && staffVoiceChannel.parentId !== botConfig.supportCategoryId) {
            return interaction.reply({ 
              content: '❌ | يجب أن تكون في إحدى قنوات الدعم الصوتي لتقديم المساعدة.', 
              ephemeral: true 
            });
          }
  
          ticket.status = 'in-progress';
          ticket.updatedAt = Date.now();
          io.emit('ticketUpdated', ticket);
  
          try {
            const userMember = await guild?.members.fetch(ticket.userId);
            if (userMember?.voice.channel) await userMember.voice.setChannel(staffVoiceChannel.id);
          } catch (e) {}
          
          const embed = EmbedBuilder.from(interaction.message.embeds[0])
            .setColor(0x3498DB)
            .setFields(
              { name: '⌛ | وقت الطلب : رقم التذكرة', value: `\`${ticket.id}\` | <t:${Math.floor(ticket.createdAt / 1000)}:t>`, inline: false },
              { name: '🚦 | الحالة', value: `🔵 | تحت التنفيذ بواسطة <@${interaction.user.id}>`, inline: false }
            );
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`resolve:${ticketId}`).setLabel('إنهاء الجلسة').setEmoji('🏁').setStyle(ButtonStyle.Danger),
          );
          await interaction.update({ embeds: [embed], components: [row] });
        } else if (action === 'resolve') {
          ticket.status = 'resolved';
          ticket.updatedAt = Date.now();
          io.emit('ticketUpdated', ticket);
  
          if (botConfig.resolvedVoiceChannelId) {
            try {
              const guild = await client.guilds.fetch(botConfig.guildId);
              const userMember = await guild?.members.fetch(ticket.userId);
              if (userMember?.voice.channel) {
                await userMember.voice.setChannel(botConfig.resolvedVoiceChannelId);
              }
            } catch (e) {}
          }
  
          const embed = EmbedBuilder.from(interaction.message.embeds[0])
            .setColor(0x2ECC71)
            .setFields(
              { name: '⌛ | وقت الطلب : رقم التذكرة', value: `\`${ticket.id}\` | <t:${Math.floor(ticket.createdAt / 1000)}:t>`, inline: false },
              { name: '🚦 | الحالة', value: `✅ | تم حل الطلب بواسطة <@${interaction.user.id}>`, inline: false }
            );
          await interaction.update({ embeds: [embed], components: [] });
        }
      }
    });
  
    client.on(Events.MessageCreate, async (message) => {
      // Note: This requires MessageContent intent
      if (message.content === '!setup-status' && message.member?.permissions.has(PermissionFlagsBits.Administrator)) {
        await sendAdminControlPanel(message.channelId);
        await message.delete().catch(() => {});
      }
    });

    await client.login(token);
    discordClient = client;
    return client;
  }

  try {
    try {
      console.log('Attempting login with all intents...');
      await tryLogin(intentsWithPrivileged);
    } catch (error: any) {
      const msg = error.message || String(error);
      if (error.code === 'DISALLOWED_INTENTS' || msg.includes('disallowed intents') || msg.includes('INTENTS_MISSING')) {
        console.warn('Privileged intents disallowed. Retrying with minimal intents...');
        if (discordClient) {
          try { discordClient.destroy(); } catch (e) {}
          discordClient = null;
        }
        await tryLogin(intentsMinimal);
        console.log('Login successful with minimal intents.');
      } else {
        throw error;
      }
    }

    const commands = [
      new SlashCommandBuilder().setName('support').setDescription('Create a support request').addStringOption(opt => opt.setName('subject').setDescription('Reason').setRequired(true))
    ].map(c => c.toJSON());
    
    // Try to register commands but don't crash if it fails
    if (botConfig.clientId && botConfig.guildId && discordClient) {
      try {
        console.log('Registering commands with REST...');
        const rest = new REST({ version: '10' }).setToken(token);
        await rest.put(Routes.applicationGuildCommands(botConfig.clientId, botConfig.guildId), { body: commands });
        console.log('Commands registered successfully.');
      } catch (restError: any) {
        console.warn('REST Command Registration failed, but bot is logged in:', restError);
      }
    }
    
    return { success: true };
  } catch (error: any) {
    console.error('Failed to initialize Discord bot:', error);
    if (discordClient) {
      try { discordClient.destroy(); } catch (e) {}
      discordClient = null;
    }
    
    let userFriendlyError = 'فشل تسجيل الدخول لأسباب فنية.';
    let technicalDetail = error.message || String(error);

    if (error.code === 'DISALLOWED_INTENTS' || technicalDetail.includes('disallowed intents')) {
      userFriendlyError = 'يجب تفعيل خيارات Intents (Message Content Intent) من لوحة تحكم ديسكورد (Bot Section).';
    } else if (error.message === 'INVALID_TOKEN' || technicalDetail.includes('An invalid token was provided')) {
      userFriendlyError = 'التوكن المدخل غير صحيح. تأكد من نسخه بشكل كامل.';
    } else if (technicalDetail.includes('not authorized')) {
      userFriendlyError = 'خطأ في الصلاحيات: تأكد من Client ID و Guild ID بشكل صحيح.';
    } else {
      userFriendlyError = `فشل الاتصال: ${technicalDetail}`;
    }
    
    return { success: false, error: userFriendlyError, detail: technicalDetail };
  }
}

io.on('connection', (socket) => {
  console.log('Dashboard connected:', socket.id);
  
  // Send current tickets on connect
  socket.emit('initialTickets', tickets);

  socket.on('resolveTicket', (ticketId: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket) {
      ticket.status = 'resolved';
      ticket.updatedAt = Date.now();
      io.emit('ticketUpdated', ticket);
      
      // Optionally notify user in Discord
      if (discordClient) {
        // Find user or channel to notify...
      }
    }
  });

  socket.on('claimTicket', (ticketId: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket) {
      ticket.status = 'in-progress';
      ticket.updatedAt = Date.now();
      io.emit('ticketUpdated', ticket);
    }
  });
});

// --- API Routes ---
app.get("/api/status", (req, res) => {
  res.json({
    running: !!discordClient?.isReady(),
    username: discordClient?.user?.tag || ''
  });
});

app.get("/api/config", (req, res) => {
  res.json(botConfig);
});

app.post("/api/config", (req, res) => {
  botConfig = { ...botConfig, ...req.body };
  saveConfig();
  res.json({ success: true });
});

app.post("/api/trigger-setup", async (req, res) => {
  if (!discordClient || !discordClient.isReady()) {
    return res.status(400).json({ success: false, error: 'البوت غير متصل حالياً' });
  }

  const { channelId } = req.body;
  if (!channelId) return res.status(400).json({ success: false, error: 'يجب تحديد معرف القناة' });

  try {
    await sendAdminControlPanel(channelId);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/start-bot", async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ success: false, error: 'يجب إدخال التوكن أولاً' });
  
  console.log('Attempting to start bot with provided token...');
  const result = await setupDiscordBot(token);
  if (result.success) {
    botConfig.token = token;
    saveConfig();
    res.json({ success: true, status: { running: true, username: discordClient?.user?.tag } });
  } else {
    res.status(500).json({ success: false, error: result.error });
  }
});

app.post("/api/stop-bot", (req, res) => {
  if (discordClient) {
    discordClient.destroy();
    discordClient = null;
    res.json({ success: true, status: { running: false, username: '' } });
  } else {
    res.json({ success: true, status: { running: false, username: '' } });
  }
});

app.get("/api/tickets", (req, res) => {
  res.json(tickets);
});

// --- Vite Middleware & Startup ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
    // Start bot in background after server is up
    setupDiscordBot().catch(e => console.error('Initial bot setup failed:', e));
  });
}

startServer();
