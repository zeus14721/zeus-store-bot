import { Client, GatewayIntentBits, ChannelType, PermissionFlagsBits } from 'discord.js';

const token = process.env.DISCORD_TOKEN || process.env.TOKEN;
if (!token) {
  console.error('[Zeus Store] ERROR: DISCORD_TOKEN is not set.');
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const roleNames = [
  { name: 'Zeus 👑', color: 0xF5B642, hoist: true },
  { name: 'Zeus Store', color: 0x5865F2 },
  { name: 'Customer', color: 0x57F287 },
  { name: 'Support', color: 0x3498DB },
];

const layout = [
  { category: 'ZEUS STORE', channels: [
    ['welcome', 'text'],
    ['announcements', 'text'],
    ['store', 'text'],
  ]},
  { category: 'PRODUCTS', channels: [
    ['steam', 'text'],
    ['games', 'text'],
    ['gift-cards', 'text'],
  ]},
  { category: 'COMMUNITY', channels: [
    ['general', 'text'],
    ['media', 'text'],
  ]},
  { category: 'SUPPORT', channels: [
    ['support', 'text'],
    ['orders', 'text'],
    ['🔊 Support Room', 'voice'],
  ]},
];

async function ensureRole(guild, spec) {
  let role = guild.roles.cache.find(r => r.name === spec.name);
  if (!role) {
    role = await guild.roles.create({ name: spec.name, color: spec.color, hoist: !!spec.hoist, reason: 'Zeus Store automatic setup' });
    console.log(`[Zeus Store] Created role: ${role.name}`);
  }
  return role;
}

async function ensureCategory(guild, name) {
  let category = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === name);
  if (!category) {
    category = await guild.channels.create({ name, type: ChannelType.GuildCategory, reason: 'Zeus Store automatic setup' });
    console.log(`[Zeus Store] Created category: ${name}`);
  }
  return category;
}

async function ensureChannel(guild, category, name, type) {
  let channel = guild.channels.cache.find(c => c.parentId === category.id && c.name === name);
  if (!channel) {
    channel = await guild.channels.create({
      name,
      type: type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText,
      parent: category.id,
      reason: 'Zeus Store automatic setup',
    });
    console.log(`[Zeus Store] Created channel: ${name}`);
  }
  return channel;
}

async function setupGuild(guild) {
  console.log(`[Zeus Store] Setting up: ${guild.name}`);

  if (!guild.members.me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    console.error(`[Zeus Store] Missing Manage Channels permission in ${guild.name}`);
    return;
  }

  for (const role of roleNames) {
    await ensureRole(guild, role).catch(err => console.error('[Role]', err.message));
  }

  for (const group of layout) {
    const category = await ensureCategory(guild, group.category);
    for (const [name, type] of group.channels) {
      await ensureChannel(guild, category, name, type).catch(err => console.error('[Channel]', err.message));
    }
  }

  const me = guild.members.me;
  const zeusRole = guild.roles.cache.find(r => r.name === 'Zeus Store');
  if (zeusRole && me && me.roles.highest.position < zeusRole.position) {
    console.log('[Zeus Store] Put the bot role above Zeus Store/managed roles if role management is needed.');
  }

  console.log(`[Zeus Store] Setup complete: ${guild.name}`);
}

client.once('ready', async () => {
  console.log(`[Zeus Store] Online as ${client.user.tag}`);
  for (const guild of client.guilds.cache.values()) {
    try { await setupGuild(guild); } catch (err) { console.error(`[Zeus Store] Setup failed in ${guild.name}:`, err); }
  }
  client.user.setPresence({ activities: [{ name: 'Zeus Store | /setup' }], status: 'online' });
});

client.on('guildCreate', async guild => {
  try { await setupGuild(guild); } catch (err) { console.error('[Zeus Store] New guild setup failed:', err); }
});

process.on('unhandledRejection', err => console.error('[Zeus Store] Unhandled rejection:', err));
process.on('uncaughtException', err => console.error('[Zeus Store] Uncaught exception:', err));

client.login(token).catch(err => {
  console.error('[Zeus Store] Login failed. Check DISCORD_TOKEN and bot configuration.', err.message);
  process.exit(1);
});
