import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { errorEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('say')
        .setDescription('Send a message as the bot')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addStringOption(option =>
            option
                .setName('text')
                .setDescription('The message to send')
                .setRequired(true)
                .setMaxLength(2000)
        )
        .addChannelOption(option =>
            option
                .setName('channel')
                .setDescription('Channel to send the message in (defaults to current channel)')
                .setRequired(false)
        ),

    category: 'Utility',

    async execute(interaction) {
        try {
            const text = interaction.options.getString('text');
            const targetChannel = interaction.options.getChannel('channel') ?? interaction.channel;

            const permissions = targetChannel.permissionsFor(interaction.guild.members.me);
            if (!permissions?.has(PermissionFlagsBits.SendMessages)) {
                return await interaction.reply({
                    embeds: [errorEmbed('Missing Permissions', `I don't have permission to send messages in ${targetChannel}.`)],
                    flags: MessageFlags.Ephemeral
                });
            }

            await targetChannel.send(text);

            await interaction.reply({
                content: `✅ Message sent in ${targetChannel}!`,
                flags: MessageFlags.Ephemeral
            });

            logger.info('Say command used', {
                userId: interaction.user.id,
                userTag: interaction.user.tag,
                guildId: interaction.guild.id,
                channelId: targetChannel.id,
                messageLength: text.length,
            });
        } catch (error) {
            logger.error('Error in say command:', error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    embeds: [errorEmbed('Error', 'Failed to send the message. Please try again.')],
                    flags: MessageFlags.Ephemeral
                });
            }
        }
    },
};
