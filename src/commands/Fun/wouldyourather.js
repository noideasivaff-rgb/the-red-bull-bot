import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const DILEMMAS = [
  ['Have unlimited free Wi-Fi everywhere', 'Have unlimited battery life on all devices'],
  ['Only play one video game for the rest of your life', 'Never play the same video game twice'],
  ['Be able to speak every human language', 'Be able to talk to animals'],
  ['Live without music for a year', 'Live without movies/YouTube for a year'],
  ['Always have 10ms ping in every game', 'Always get 240 FPS on any PC'],
  ['Wake up 2 hours earlier every day with full energy', 'Need only 3 hours of sleep per night'],
  ['Find ₹500 on the street every week', 'Get a free meal at any restaurant once a week'],
  ['Have a pause button for real life', 'Have a 10-second rewind button for real life'],
];

export default {
  data: new SlashCommandBuilder()
    .setName('wouldyourather')
    .setDescription('Vote on a fun Would You Rather dilemma with your server!'),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const [optA, optB] = DILEMMAS[Math.floor(Math.random() * DILEMMAS.length)];
    const votesA = new Set();
    const votesB = new Set();

    const buildEmbed = () =>
      createEmbed({
        title: '🤔 Would You Rather...',
        description: `🅰️ **${optA}**\n— Votes: **${votesA.size}**\n\n🅱️ **${optB}**\n— Votes: **${votesB.size}**`,
        color: 'primary',
        footer: 'Click A or B to cast or switch your vote!',
      });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('wyr_a').setLabel('Option A').setEmoji('🅰️').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('wyr_b').setLabel('Option B').setEmoji('🅱️').setStyle(ButtonStyle.Danger)
    );

    await InteractionHelper.safeEditReply(interaction, {
      embeds: [buildEmbed()],
      components: [row],
    });
    const msg = await interaction.fetchReply();

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 180_000,
    });

    collector.on('collect', async (btn) => {
      if (btn.customId === 'wyr_a') {
        votesB.delete(btn.user.id);
        votesA.add(btn.user.id);
      } else {
        votesA.delete(btn.user.id);
        votesB.add(btn.user.id);
      }
      await btn.update({ embeds: [buildEmbed()], components: [row] });
    });

    collector.on('end', async () => {
      await InteractionHelper.safeEditReply(interaction, { components: [] }).catch(() => {});
    });
  },
};
