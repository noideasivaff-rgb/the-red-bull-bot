import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { joinVoiceChannel } from '@discordjs/voice';
import { successEmbed, errorEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('join')
        .setDescription('Bot joins your voice channel')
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

            joinVoiceChannel({
                channelId: channel.id,
                guildId: interaction.guild.id,
                adapterCreator: interaction.guild.voiceAdapterCreator,
            });

            logger.info(`Joined voice channel`, {
                channelId: channel.id,
                channelName: channel.name,
                guildId: interaction.guild.id,
                userId: interaction.user.id,
            });

            await InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Joined!', `Successfully joined **${channel.name}**!`)]
            });
        } catch (error) {
            logger.error('Error in join command:', error);
            await InteractionHelper.safeEditReply(interaction, {
                embeds: [errorEmbed('Error', 'Failed to join the voice channel. Please try again.')]
            });
        }
    },
};
