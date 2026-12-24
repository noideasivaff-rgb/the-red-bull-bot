import { Events } from "discord.js";
import { logger, startupLog } from "../utils/logger.js";
import config from "../config/application.js";
import { reconcileReactionRoleMessages } from "../services/reactionRoleService.js";
import { init247VoiceOnStartup } from "../utils/voice247.js";

export default {
  name: Events.ClientReady,
  once: true,

  async execute(client) {
    try {
      client.user.setPresence(config.bot.presence);

      startupLog(`Ready! Logged in as ${client.user.tag}`);
      startupLog(`Serving ${client.guilds.cache.size} guild(s)`);
      startupLog(`Loaded ${client.commands.size} commands`);

      const reconciliationSummary = await reconcileReactionRoleMessages(client);
      startupLog(
        `Reaction role reconciliation: scanned ${reconciliationSummary.scannedMessages}, removed ${reconciliationSummary.removedMessages}, errors ${reconciliationSummary.errors}`
      );

      client.inviteCache = new Map();
      let cachedGuilds = 0;
      for (const [guildId, guild] of client.guilds.cache) {
        try {
          const invites = await guild.invites.fetch();
          client.inviteCache.set(guildId, invites);
          cachedGuilds++;
        } catch (err) {
          logger.debug(`Could not cache invites for guild ${guildId}: ${err.message}`);
        }
      }
      startupLog(`Invite cache loaded for ${cachedGuilds} guild(s)`);

      await init247VoiceOnStartup(client);
    } catch (error) {
      logger.error("Error in ready event:", error);
    }
  },
};


