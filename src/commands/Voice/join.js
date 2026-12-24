import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { successEmbed, errorEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { connect247Voice } from '../../utils/voice247.js';

export default {
    data: new SlashCommandBuilder()
        .setName('join')
        .setDescription('Bot joins your voice channel (24/7 auto-reconnect enabled)')
        .setDMPermission(false),

    category: 'Voice',

    async execute(interaction) {
        try {
            await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });

            const channel = interaction.member.voice.channel;

            if (!channel) {
                return await InteractionHelper.safeEditReply(interaction, {
                    embeds: [errorEmbed('Not in Voice Channel', 'You need to be in a voice channel first!')]
                });
            }

            const permissions = channel.permissionsFor(interaction.guild.members.me);
            if (!permissions.has('Connect') || !permissions.has('Speak')) {
                return await InteractionHelper.safeEditReply(interaction, {
                    embeds: [errorEmbed('Missing Permissions', 'I need **Connect** and **Speak** permissions in that channel!')]
                });
            }

            await connect247Voice(interaction.client, interaction.guild.id, channel.id);

            logger.info(`Joined voice channel (24/7 mode)`, {
                channelId: channel.id,
                channelName: channel.name,
                guildId: interaction.guild.id,
                userId: interaction.user.id,
            });

            await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Joined (24/7 Mode)!', `Successfully joined **${channel.name}** with auto-reconnect enabled!`)]
            });
        } catch (error) {
            logger.error('Error in join command:', error);
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [errorEmbed('Error', 'Failed to join the voice channel. Please try again.')]
            });
        }
    },
};
