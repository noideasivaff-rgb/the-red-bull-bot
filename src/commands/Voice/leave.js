import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { successEmbed, errorEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { disconnect247Voice } from '../../utils/voice247.js';

export default {
    data: new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Bot leaves the voice channel')
        .setDMPermission(false),

    category: 'Voice',

    async execute(interaction) {
        try {
            await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });

            const channelId = disconnect247Voice(interaction.guild.id);

            if (!channelId) {
                return await InteractionHelper.safeEditReply(interaction, {
                    embeds: [errorEmbed('Not Connected', 'I am not in any voice channel right now!')]
                });
            }

            const channel = interaction.guild.channels.cache.get(channelId);
            const channelName = channel?.name || 'the voice channel';

            logger.info(`Left voice channel`, {
                channelId,
                channelName,
                guildId: interaction.guild.id,
                userId: interaction.user.id,
            });

            await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Left!', `Successfully left **${channelName}**!`)]
            });
        } catch (error) {
            logger.error('Error in leave command:', error);
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [errorEmbed('Error', 'Failed to leave the voice channel. Please try again.')]
            });
        }
    },
};
