import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// Initialize Gemini API client
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Simple local JSON database path for bot data persistence
const DB_PATH = path.join(process.cwd(), "bots_db.json");

interface BotFile {
  name: string;
  content: string;
}

interface BotLog {
  timestamp: string;
  type: "info" | "warn" | "error" | "success" | "discord";
  text: string;
}

interface SandboxMessage {
  id: string;
  author: string;
  avatar: string;
  content: string;
  timestamp: string;
  isBot: boolean;
}

interface Bot {
  id: string;
  name: string;
  avatar: string; // URL or local designation
  token: string;
  prefix: string;
  status: "online" | "offline" | "error";
  env: Record<string, string>;
  files: Record<string, string>;
  logs: BotLog[];
  sandboxMessages: SandboxMessage[];
  stats: {
    cpu: number;
    memory: number;
    uptime: number;
    ping: number;
  };
}

// Initial seed bots if DB file doesn't exist
const DEFAULT_BOTS: Bot[] = [
  {
    id: "bot-helper-1",
    name: "Astro Helper",
    avatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    token: "MTExOTg3NjU0MzIxMDk4NzY1NA.G1A2B3.C4D5E6F7G8H9I0J1K2L3M4N5O6P",
    prefix: "!",
    status: "online",
    env: {
      "WELCOME_CHANNEL": "general",
      "ADMIN_ROLE": "Mod",
      "COLOR_ACCENT": "#4F46E5"
    },
    files: {
      "index.js": `/**
 * Astro Helper - Main Discord Bot Entry File
 * Built with discord.js v14
 */

const { Client, GatewayIntentBits } = require('discord.js');
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
const commands = require('./commands.js');

client.on('ready', () => {
  console.log(\`Logged in as \${client.user.tag}!\`);
  client.user.setActivity('Helping Discord Server!', { type: 'PLAYING' });
});

client.on('messageCreate', async (message) => {
  // Ignore bots
  if (message.author.bot) return;

  const prefix = process.env.PREFIX || '!';
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();

  console.log(\`[DISCORD] Executed command: \${commandName} by \${message.author.username}\`);

  if (commands[commandName]) {
    try {
      await commands[commandName](message, args);
    } catch (error) {
      console.error(\`[ERROR] Failed to run command: \${commandName}\`, error);
      message.reply('Sorry, there was an error executing that command!');
    }
  } else {
    message.reply(\`Unknown command! Try typing \`\${prefix}help\` to see what I can do!\`);
  }
});

client.login(process.env.DISCORD_TOKEN);`,
      "commands.js": `/**
 * Bot Command Handler
 */

module.exports = {
  ping: async (message, args) => {
    const pings = ['🏓 Pong!', 'Calculating delay...'];
    const reply = await message.reply(pings[0]);
    console.log('[BOT] Command ping executed');
  },

  help: async (message, args) => {
    const helpText = \`**Available Commands:**
• \`!ping\` - Check bot latency
• \`!server\` - Show server information
• \`!ai [question]\` - Ask the bot's built-in brain
• \`!avatar\` - View user avatar\`;
    await message.reply(helpText);
  },

  server: async (message, args) => {
    await message.reply(\`🏰 **Server Name:** Galactic Empire\\n👥 **Members:** 13,337\\n⚡ **Region:** Global\`);
  },

  ai: async (message, args) => {
    if (!args.length) {
      return message.reply('Please provide a prompt! E.g. \`!ai explain black holes\`');
    }
    await message.reply('Thinking... 🧠');
  }
};`,
      "package.json": `{
  "name": "astro-helper",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "discord.js": "^14.14.1"
  }
}`,
      ".env": `DISCORD_TOKEN=MTExOTg3NjU0MzIxMDk4NzY1NA.G1A2B3.C4D5E6F7G8H9I0J1K2L3M4N5O6P
PREFIX=!
PORT=8080`
    },
    logs: [
      { timestamp: new Date(Date.now() - 3600000).toISOString(), type: "info", text: "Booting Discord Bot container..." },
      { timestamp: new Date(Date.now() - 3590000).toISOString(), type: "success", text: "Dependencies successfully installed from package.json" },
      { timestamp: new Date(Date.now() - 3580000).toISOString(), type: "info", text: "Loaded environment variables from .env" },
      { timestamp: new Date(Date.now() - 3570000).toISOString(), type: "discord", text: "[DISCORD] Connecting to Discord Gateway..." },
      { timestamp: new Date(Date.now() - 3560000).toISOString(), type: "success", text: "[DISCORD] Ready! Logged in as Astro Helper#1337" },
      { timestamp: new Date(Date.now() - 1800000).toISOString(), type: "info", text: "[SYSTEM] Memory footprint stable at 42.4 MB (0.84% allocations)" },
      { timestamp: new Date(Date.now() - 900000).toISOString(), type: "discord", text: "[DISCORD] Heartbeat acknowledged (24ms)" }
    ],
    sandboxMessages: [
      { id: "msg-1", author: "Noman", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=60", content: "!ping", timestamp: new Date(Date.now() - 120000).toISOString(), isBot: false },
      { id: "msg-2", author: "Astro Helper", avatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=60", content: "🏓 Pong!", timestamp: new Date(Date.now() - 119500).toISOString(), isBot: true },
      { id: "msg-3", author: "Noman", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=60", content: "!help", timestamp: new Date(Date.now() - 60000).toISOString(), isBot: false },
      { id: "msg-4", author: "Astro Helper", avatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=60", content: "**Available Commands:**\n• `!ping` - Check bot latency\n• `!server` - Show server information\n• `!ai [question]` - Ask the bot's built-in brain\n• `!avatar` - View user avatar", timestamp: new Date(Date.now() - 59500).toISOString(), isBot: true }
    ],
    stats: {
      cpu: 1.4,
      memory: 42.4,
      uptime: 3600,
      ping: 24
    }
  }
];

// Load bots database from file or use defaults
function loadBots(): Bot[] {
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = fs.readFileSync(DB_PATH, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Failed to load bots database file, reverting to defaults", error);
  }
  // Write default bots to file initially
  saveBots(DEFAULT_BOTS);
  return DEFAULT_BOTS;
}

function saveBots(bots: Bot[]) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(bots, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to save bots database", error);
  }
}

let bots = loadBots();

// Periodically simulate bot execution metrics (noise simulation for real dashboard look)
setInterval(() => {
  let changed = false;
  bots = bots.map(bot => {
    if (bot.status === "online") {
      changed = true;
      const cpuDelta = (Math.random() - 0.5) * 0.4;
      const memDelta = (Math.random() - 0.5) * 0.2;
      const pingDelta = Math.round((Math.random() - 0.5) * 4);

      // Random logs simulation occasionally (10% chance)
      let botLogs = [...bot.logs];
      if (Math.random() < 0.08) {
        const timestamp = new Date().toISOString();
        const logsTemplates = [
          { type: "info" as const, text: `[SYSTEM] RAM utilization: ${bot.stats.memory.toFixed(1)} MB` },
          { type: "discord" as const, text: `[DISCORD] Heartbeat acknowledged (${Math.max(10, bot.stats.ping)}ms)` },
          { type: "info" as const, text: "[SYSTEM] Garbage collection executed successfully" },
          { type: "discord" as const, text: `[DISCORD] Shard 0: Gateway websocket connection is healthy` }
        ];
        const chosenLog = logsTemplates[Math.floor(Math.random() * logsTemplates.length)];
        botLogs.push({ timestamp, ...chosenLog });
        if (botLogs.length > 50) botLogs.shift(); // Keep logs size in check
      }

      return {
        ...bot,
        logs: botLogs,
        stats: {
          cpu: Math.max(0.1, Math.min(10.0, bot.stats.cpu + cpuDelta)),
          memory: Math.max(15, Math.min(256, bot.stats.memory + memDelta)),
          uptime: bot.stats.uptime + 10,
          ping: Math.max(5, Math.min(150, bot.stats.ping + pingDelta))
        }
      };
    }
    return bot;
  });

  if (changed) {
    saveBots(bots);
  }
}, 10000);

// --- REST API ENDPOINTS ---

// Get all bots
app.get("/api/bots", (req, res) => {
  res.json(bots.map(b => ({
    id: b.id,
    name: b.name,
    avatar: b.avatar,
    status: b.status,
    prefix: b.prefix,
    stats: b.stats
  })));
});

// Get bot details
app.get("/api/bots/:id", (req, res) => {
  const bot = bots.find(b => b.id === req.params.id);
  if (!bot) {
    return res.status(404).json({ error: "Bot not found" });
  }
  res.json(bot);
});

// Create new bot
app.post("/api/bots", (req, res) => {
  const { name, prefix, avatar, files } = req.body;
  if (!name || !prefix) {
    return res.status(400).json({ error: "Name and prefix are required" });
  }

  const defaultAvatar = avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;
  const botId = `bot-${Date.now()}`;
  const token = `MTEx${Math.random().toString(36).substring(2, 8).toUpperCase()}NDI${Math.random().toString(36).substring(2, 10).toUpperCase()}.${Math.random().toString(36).substring(2, 8).toUpperCase()}.${Math.random().toString(36).substring(2, 20).toUpperCase()}`;

  // If the user uploaded files, we can use them directly or fall back to defaults
  const botFiles: Record<string, string> = {};
  
  if (files && typeof files === "object" && Object.keys(files).length > 0) {
    Object.assign(botFiles, files);
    
    // Ensure .env is present
    if (!botFiles[".env"]) {
      botFiles[".env"] = `DISCORD_TOKEN=${token}\nPREFIX=${prefix}\nPORT=8080`;
    }
    // Ensure package.json is present
    if (!botFiles["package.json"]) {
      botFiles["package.json"] = `{
  "name": "${name.toLowerCase().replace(/\s+/g, "-")}",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "discord.js": "^14.14.1"
  }
}`;
    }
  } else {
    // Standard template
    botFiles["index.js"] = `/**
 * ${name} - Main Discord Bot Entry File
 * Built with discord.js v14
 */

const { Client, GatewayIntentBits } = require('discord.js');
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
const commands = require('./commands.js');

client.on('ready', () => {
  console.log(\`Logged in as \${client.user.tag}!\`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const prefix = process.env.PREFIX || '${prefix}';
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();

  console.log(\`[DISCORD] Executed command: \${commandName} by \${message.author.username}\`);

  if (commands[commandName]) {
    try {
      await commands[commandName](message, args);
    } catch (error) {
      console.error(\`[ERROR] Failed to run command: \${commandName}\`, error);
      message.reply('Sorry, there was an error executing that command!');
    }
  }
});

client.login(process.env.DISCORD_TOKEN);`;

    botFiles["commands.js"] = `/**
 * Bot Command Handler
 */

module.exports = {
  ping: async (message, args) => {
    await message.reply('🏓 Pong!');
  },

  help: async (message, args) => {
    await message.reply('**Commands:**\\n• \`ping\`\\n• \`hello\`');
  },

  hello: async (message, args) => {
    await message.reply(\`Hello, \${message.author.username}! 👋\`);
  }
};`;

    botFiles["package.json"] = `{
  "name": "${name.toLowerCase().replace(/\s+/g, "-")}",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "discord.js": "^14.14.1"
  }
}`;

    botFiles[".env"] = `DISCORD_TOKEN=${token}\nPREFIX=${prefix}`;
  }

  const newBot: Bot = {
    id: botId,
    name,
    avatar: defaultAvatar,
    token,
    prefix,
    status: "offline",
    env: {
      "DISCORD_TOKEN": token,
      "PREFIX": prefix
    },
    files: botFiles,
    logs: [
      { timestamp: new Date().toISOString(), type: "info", text: "Bot workspace initialized." },
      { timestamp: new Date().toISOString(), type: "success", text: "Ready to deploy files. Press Start to boot the bot!" }
    ],
    sandboxMessages: [
      { id: "msg-init-1", author: "System", avatar: "https://api.dicebear.com/7.x/identicon/svg?seed=system", content: "👋 Welcome to the Bot Sandbox. Start the bot and send messages using the prefix to test commands!", timestamp: new Date().toISOString(), isBot: true }
    ],
    stats: {
      cpu: 0,
      memory: 0,
      uptime: 0,
      ping: 0
    }
  };

  bots.push(newBot);
  saveBots(bots);
  res.status(201).json(newBot);
});

// Delete bot
app.delete("/api/bots/:id", (req, res) => {
  const index = bots.findIndex(b => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }
  bots.splice(index, 1);
  saveBots(bots);
  res.json({ success: true });
});

// Start Bot
app.post("/api/bots/:id/start", (req, res) => {
  const botIndex = bots.findIndex(b => b.id === req.params.id);
  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  const bot = bots[botIndex];
  if (bot.status === "online") {
    return res.json({ success: true, message: "Bot already running" });
  }

  bot.status = "online";
  bot.stats = {
    cpu: 1.2,
    memory: 38.5,
    uptime: 0,
    ping: 28
  };

  bot.logs.push(
    { timestamp: new Date().toISOString(), type: "info", text: "Booting Discord Bot container..." },
    { timestamp: new Date(Date.now() + 500).toISOString(), type: "info", text: "Resolving dependencies from package.json..." },
    { timestamp: new Date(Date.now() + 1000).toISOString(), type: "success", text: "Successfully linked packages (discord.js resolved)" },
    { timestamp: new Date(Date.now() + 1200).toISOString(), type: "info", text: "Loaded environment variables from .env" },
    { timestamp: new Date(Date.now() + 1500).toISOString(), type: "discord", text: "[DISCORD] Connecting to Discord Gateway Websocket..." },
    { timestamp: new Date(Date.now() + 2000).toISOString(), type: "success", text: `[DISCORD] Ready! Logged in as ${bot.name}#${Math.floor(1000 + Math.random() * 9000)}` }
  );

  bots[botIndex] = bot;
  saveBots(bots);
  res.json(bot);
});

// Stop Bot
app.post("/api/bots/:id/stop", (req, res) => {
  const botIndex = bots.findIndex(b => b.id === req.params.id);
  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  const bot = bots[botIndex];
  bot.status = "offline";
  bot.stats = { cpu: 0, memory: 0, uptime: 0, ping: 0 };
  bot.logs.push(
    { timestamp: new Date().toISOString(), type: "warn", text: "Received termination signal (SIGTERM)." },
    { timestamp: new Date(Date.now() + 400).toISOString(), type: "info", text: "[DISCORD] Disconnected gracefully from Discord gateway." },
    { timestamp: new Date(Date.now() + 800).toISOString(), type: "warn", text: "Process terminated with exit code 0." }
  );

  bots[botIndex] = bot;
  saveBots(bots);
  res.json(bot);
});

// Save / Update Bot File
app.post("/api/bots/:id/files", (req, res) => {
  const { fileName, content } = req.body;
  if (!fileName) {
    return res.status(400).json({ error: "File name is required" });
  }

  const botIndex = bots.findIndex(b => b.id === req.params.id);
  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  const bot = bots[botIndex];
  bot.files[fileName] = content;

  // Sync token and prefix if edits happened directly to .env
  if (fileName === ".env") {
    const lines = content.split("\n");
    lines.forEach((line: string) => {
      const parts = line.split("=");
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const value = parts.slice(1).join("=").trim();
        if (key === "PREFIX") {
          bot.prefix = value;
        } else if (key === "DISCORD_TOKEN") {
          bot.token = value;
        }
      }
    });
  }

  bot.logs.push({
    timestamp: new Date().toISOString(),
    type: "info",
    text: `[SYSTEM] Saved file: ${fileName}`
  });

  bots[botIndex] = bot;
  saveBots(bots);
  res.json(bot);
});

// Delete Bot File
app.delete("/api/bots/:id/files", (req, res) => {
  const { fileName } = req.body;
  if (!fileName) {
    return res.status(400).json({ error: "File name is required" });
  }

  const botIndex = bots.findIndex(b => b.id === req.params.id);
  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  const bot = bots[botIndex];
  if (fileName === "index.js") {
    return res.status(400).json({ error: "Cannot delete core index.js entry point" });
  }

  delete bot.files[fileName];
  bot.logs.push({
    timestamp: new Date().toISOString(),
    type: "warn",
    text: `[SYSTEM] Deleted file: ${fileName}`
  });

  bots[botIndex] = bot;
  saveBots(bots);
  res.json(bot);
});

// Sandbox Interaction Simulation
app.post("/api/bots/:id/sandbox", async (req, res) => {
  const { author, content } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Content is required" });
  }

  const botIndex = bots.findIndex(b => b.id === req.params.id);
  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  const bot = bots[botIndex];
  const userMsg: SandboxMessage = {
    id: `msg-${Date.now()}-user`,
    author: author || "Noman",
    avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=60",
    content,
    timestamp: new Date().toISOString(),
    isBot: false
  };

  bot.sandboxMessages.push(userMsg);
  if (bot.sandboxMessages.length > 50) bot.sandboxMessages.shift();

  // If the bot is offline, it can't reply
  if (bot.status !== "online") {
    bot.sandboxMessages.push({
      id: `msg-${Date.now()}-offline`,
      author: "System",
      avatar: "https://api.dicebear.com/7.x/identicon/svg?seed=system",
      content: "⚠️ Bot is currently offline. Start the bot from the dashboard to interact with it.",
      timestamp: new Date().toISOString(),
      isBot: true
    });
    bots[botIndex] = bot;
    saveBots(bots);
    return res.json(bot);
  }

  // Trigger Discord Event Log
  bot.logs.push({
    timestamp: new Date().toISOString(),
    type: "discord",
    text: `[DISCORD] Message from ${userMsg.author}: "${content}"`
  });

  // Evaluate command response
  let responseText = "";
  const prefix = bot.prefix || "!";

  if (content.startsWith(prefix)) {
    const fullCmd = content.slice(prefix.length).trim();
    const args = fullCmd.split(/ +/);
    const commandName = args.shift().toLowerCase();

    // Check files to see if we can extract custom reply
    let commandsCode = bot.files["commands.js"] || "";
    let replyMatched = false;

    // A simple parse of the user's custom commands
    // Try to matches commandName inside the text
    // E.g. find commandName as a key in the module.exports dictionary
    const regexCmd = new RegExp(`['"]?${commandName}['"]?\\s*:\\s*(?:async\\s*)?\\((?:message|msg|e)[^\\)]*\\)\\s*=>\\s*\\{([^\\}]*)\\}`, "s");
    const match = commandsCode.match(regexCmd);

    if (match) {
      const codeBlock = match[1];
      // Search for `.reply('...')` or `.reply("...")` or `.reply(\`...\`)` inside the code block
      const replyMatch = codeBlock.match(/reply\(\s*['"`]([^'`"]*)['"`]\s*\)/);
      if (replyMatch) {
        responseText = replyMatch[1].replace(/\\n/g, "\n");
        replyMatched = true;
      }
    }

    if (!replyMatched) {
      // General fallbacks if it's one of our seed commands
      if (commandName === "ping") {
        responseText = "🏓 Pong! (Simulated latency: " + bot.stats.ping + "ms)";
      } else if (commandName === "help") {
        responseText = `**Commands list for ${bot.name}:**\n` +
          Object.keys(bot.files).map(f => {
            if (f === "commands.js") {
              // Try to list matching lines like key: async (message...
              const fileContent = bot.files[f];
              const matches = [...fileContent.matchAll(/([a-zA-Z0-9_]+)\s*:\s*(?:async\s*)?\(/g)];
              if (matches.length > 0) {
                return matches.map(m => `• \`${prefix}${m[1]}\``).join("\n");
              }
            }
            return "";
          }).filter(Boolean).join("\n") || `• \`${prefix}ping\`\n• \`${prefix}help\``;
      } else if (commandName === "hello") {
        responseText = `Hello, ${userMsg.author}! 👋 Greetings from ${bot.name}!`;
      } else if (commandName === "server") {
        responseText = `🏰 **Server:** Bot Playground\n👥 **Users:** 1\n⚡ **Hosting:** Premium Node Sandbox`;
      } else if (commandName === "ai") {
        const query = args.join(" ");
        if (!query) {
          responseText = "Please provide an instruction for my AI brain! E.g. `!ai write a poem`";
        } else if (ai) {
          try {
            // Act as the running bot using Gemini!
            const prompt = `You are a Discord Bot named "${bot.name}" running in a hosting panel. A user named "${userMsg.author}" sent you this message: "${query}". Respond as the Discord Bot in character, keep it relatively short (under 3 sentences) suitable for a Discord reply.`;
            const geminiRes = await ai.models.generateContent({
              model: "gemini-3.5-flash",
              contents: prompt
            });
            responseText = geminiRes.text || "BEEP BOOP! System processor loaded.";
          } catch (e: any) {
            responseText = `🤖 [AI Module error]: Failed to invoke Gemini model: ${e.message}`;
          }
        } else {
          responseText = "🤖 *AI logic module offline. Configure your GEMINI_API_KEY to activate bot intelligence!*";
        }
      } else {
        responseText = `⚠️ Command \`${prefix}${commandName}\` is not implemented in commands.js. Write it in the editor, and I will be able to run it!`;
      }
    }
  } else {
    // Regular conversation - if user is just chatting, let Gemini generate a smart chat response if key exists
    if (ai) {
      try {
        const prompt = `You are a Discord Bot named "${bot.name}" running in a hosting panel. A user named "${userMsg.author}" is chatting casually without a prefix: "${content}". Reply back with a short, fun, fitting Discord Bot response.`;
        const geminiRes = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt
        });
        responseText = geminiRes.text || "🤖 I heard you!";
      } catch (e) {
        responseText = "🤖 *Beep boop! I am listening.*";
      }
    } else {
      responseText = `🤖 *I only respond to commands starting with "${prefix}" or you can configure GEMINI_API_KEY to enable smart casual chats!*`;
    }
  }

  // Record bot response in logs & message list
  const botMsg: SandboxMessage = {
    id: `msg-${Date.now()}-bot`,
    author: bot.name,
    avatar: bot.avatar,
    content: responseText,
    timestamp: new Date().toISOString(),
    isBot: true
  };

  bot.sandboxMessages.push(botMsg);
  if (bot.sandboxMessages.length > 50) bot.sandboxMessages.shift();

  bot.logs.push({
    timestamp: new Date().toISOString(),
    type: "success",
    text: `[BOT] Sent response in sandbox chat: "${responseText.substring(0, 40)}${responseText.length > 40 ? "..." : ""}"`
  });

  bots[botIndex] = bot;
  saveBots(bots);
  res.json(bot);
});

// Gemini-powered Bot Helper / Debugger / Generator
app.post("/api/bots/:id/ai-helper", async (req, res) => {
  const { fileToAnalyze, action, instructions } = req.body;
  const botIndex = bots.findIndex(b => b.id === req.params.id);

  if (botIndex === -1) {
    return res.status(404).json({ error: "Bot not found" });
  }

  if (!ai) {
    return res.status(400).json({ error: "AI assistant module offline. Please configure GEMINI_API_KEY in secrets to activate." });
  }

  const bot = bots[botIndex];
  const code = bot.files[fileToAnalyze] || "";

  let prompt = "";
  if (action === "debug") {
    prompt = `You are an expert Discord Bot developer and system reliability engineer.
Review the following code file "${fileToAnalyze}" from the bot "${bot.name}":

\`\`\`javascript
${code}
\`\`\`

Identify any bugs, syntax errors, legacy discord.js practices, or potential crashes.
Provide a clear, brief diagnostic analysis (in Arabic/Arabic-friendly explanations if appropriate, or high-quality English with simple style) and output the CORRECTED, fully complete file in a JSON block matching this schema:
{
  "diagnostic": "Short bullet list explaining errors found or why it is healthy.",
  "correctedCode": "The full complete code with fixes applied"
}`;
  } else if (action === "generate-command") {
    prompt = `You are an expert Discord Bot developer.
The user wants to add a new command to their bot "${bot.name}".
Their instructions: "${instructions}"

Here is their current "commands.js" file:
\`\`\`javascript
${code}
\`\`\`

Generate the updated "commands.js" file with the new command added. Make sure it follows the exact same style (e.g. module.exports = { ... }) and contains all existing commands.
Return the result in a JSON block matching this schema:
{
  "diagnostic": "Short explanation of the command you added and how to trigger it.",
  "correctedCode": "The complete, valid commands.js file contents containing the new command and all previous commands."
}`;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            diagnostic: { type: Type.STRING },
            correctedCode: { type: Type.STRING }
          },
          required: ["diagnostic", "correctedCode"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    res.json(result);
  } catch (error: any) {
    console.error("AI Helper error:", error);
    res.status(500).json({ error: error.message || "Failed to call Gemini API" });
  }
});

// --- CLIENT ROUTING & MIDDLEWARE ---

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
