import {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState,
} from '@discordjs/voice';
import { ChannelType } from 'discord.js';
import { logger } from './logger.js';

const targetChannels = new Map(); // guildId -> channelId
const manualLeaves = new Set(); // guildId
const reconnectTimers = new Map(); // guildId -> timeout

function clearReconnectTimer(guildId) {
  const existing = reconnectTimers.get(guildId);
  if (existing) {
    clearTimeout(existing);
    reconnectTimers.delete(guildId);
  }
}

function scheduleReconnect(client, guildId, delayMs = 5000) {
  if (manualLeaves.has(guildId)) return;
  const channelId = targetChannels.get(guildId);
  if (!channelId) return;

  clearReconnectTimer(guildId);
  const timer = setTimeout(async () => {
    reconnectTimers.delete(guildId);
    if (manualLeaves.has(guildId)) return;
    try {
      await connect247Voice(client, guildId, channelId);
    } catch (err) {
      logger.warn(`24/7 VC reconnect failed for guild ${guildId}: ${err.message}`);
      scheduleReconnect(client, guildId, 15000);
    }
  }, delayMs);

  reconnectTimers.set(guildId, timer);
}

export async function connect247Voice(client, guildId, channelId) {
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) {
    throw new Error(`Guild ${guildId} not found`);
  }

  const channel = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel || (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)) {
    throw new Error(`Voice channel ${channelId} not found`);
  }

  manualLeaves.delete(guildId);
  targetChannels.set(guildId, channel.id);
  clearReconnectTimer(guildId);

  const existing = getVoiceConnection(guildId);
  if (existing && existing.joinConfig?.channelId === channel.id && existing.state.status !== VoiceConnectionStatus.Destroyed) {
    return { connection: existing, channel };
  }

  if (existing && existing.state.status !== VoiceConnectionStatus.Destroyed) {
    existing.destroy();
  }

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: true,
    selfMute: false,
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    if (manualLeaves.has(guildId)) return;
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      logger.warn(`24/7 VC disconnected in guild ${guildId}, rejoining ${channel.name}...`);
      try {
        if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
          connection.destroy();
        }
      } catch {
        // Ignore destroy errors
      }
      scheduleReconnect(client, guildId, 3000);
    }
  });

  connection.on(VoiceConnectionStatus.Destroyed, () => {
    if (!manualLeaves.has(guildId) && targetChannels.get(guildId) === channel.id) {
      scheduleReconnect(client, guildId, 5000);
    }
  });

  connection.on('error', (err) => {
    logger.warn(`24/7 VC connection error in guild ${guildId}: ${err.message}`);
  });

  logger.info(`24/7 VC connected to ${channel.name} (${channel.id}) in guild ${guild.id}`);
  return { connection, channel };
}

export function disconnect247Voice(guildId) {
  manualLeaves.add(guildId);
  targetChannels.delete(guildId);
  clearReconnectTimer(guildId);

  const connection = getVoiceConnection(guildId);
  if (!connection) return null;

  const channelId = connection.joinConfig?.channelId;
  if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
    connection.destroy();
  }
  return channelId;
}

export async function init247VoiceOnStartup(client) {
  const channelId = process.env.VOICE_CHANNEL_ID?.trim();
  if (!channelId) return;

  for (const [guildId, guild] of client.guilds.cache) {
    const channel = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
    if (channel) {
      try {
        await connect247Voice(client, guildId, channelId);
      } catch (err) {
        logger.error(`Failed to auto-join 24/7 VC ${channelId} on startup: ${err.message}`);
      }
      return;
    }
  }

  logger.warn(`Configured VOICE_CHANNEL_ID (${channelId}) was not found in any joined guild.`);
}
