import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const CHOICES = [
  { id: 'rock', label: 'Rock', emoji: '🪨', beats: 'scissors' },
  { id: 'paper', label: 'Paper', emoji: '📄', beats: 'rock' },
  { id: 'scissors', label: 'Scissors', emoji: '✂️', beats: 'paper' },
];

export default {
  data: new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Play Rock Paper Scissors against the bot or a friend!')
    .addUserOption((opt) =>
      opt.setName('opponent').setDescription('Challenge a friend (leave empty to play vs Bot)').setRequired(false)
    ),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const challenger = interaction.user;
    const opponent = interaction.options.getUser('opponent');

    if (opponent && opponent.bot && opponent.id !== interaction.client.user.id) {
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '❌ Invalid Opponent', description: 'You cannot challenge another bot!', color: 'error' })],
      });
      return;
    }

    if (opponent && opponent.id === challenger.id) {
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '❌ Invalid Opponent', description: 'You cannot challenge yourself!', color: 'error' })],
      });
      return;
    }

    const row = new ActionRowBuilder().addComponents(
      CHOICES.map((c) =>
        new ButtonBuilder()
          .setCustomId(`rps_${c.id}`)
          .setLabel(c.label)
          .setEmoji(c.emoji)
          .setStyle(ButtonStyle.Primary)
      )
    );

    const vsBot = !opponent || opponent.id === interaction.client.user.id;
    const title = vsBot ? '🪨📄✂️ Rock Paper Scissors (vs Bot)' : `🪨📄✂️ ${challenger.username} vs ${opponent.username}`;
    const desc = vsBot
      ? 'Pick your move below!'
      : `Both **${challenger.username}** and **${opponent.username}**, pick your secret move below!`;

    await InteractionHelper.safeEditReply(interaction, {
      embeds: [createEmbed({ title, description: desc, color: 'primary' })],
      components: [row],
    });
    const msg = await interaction.fetchReply();

    const picks = new Map();
    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 45_000,
    });

    collector.on('collect', async (btn) => {
      const allowed = vsBot
        ? btn.user.id === challenger.id
        : btn.user.id === challenger.id || btn.user.id === opponent.id;

      if (!allowed) {
        await btn.reply({ content: 'This game is not for you! Start your own with `/rps`.', ephemeral: true });
        return;
      }

      const choiceId = btn.customId.replace('rps_', '');
      const choice = CHOICES.find((c) => c.id === choiceId);

      if (vsBot) {
        const botChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
        let result;
        let color = 'info';
        if (choice.id === botChoice.id) {
          result = "It's a **Tie**!";
          color = 'warning';
        } else if (choice.beats === botChoice.id) {
          result = `**${challenger.username} Wins!** 🎉`;
          color = 'success';
        } else {
          result = '**Bot Wins!** 🤖';
          color = 'error';
        }

        collector.stop('done');
        await btn.update({
          embeds: [
            createEmbed({
              title: '🪨📄✂️ Rock Paper Scissors — Result',
              description: `${challenger}: ${choice.emoji} **${choice.label}**\nBot: ${botChoice.emoji} **${botChoice.label}**\n\n${result}`,
              color,
            }),
          ],
          components: [],
        });
        return;
      }

      if (picks.has(btn.user.id)) {
        await btn.reply({ content: 'You already locked in your move!', ephemeral: true });
        return;
      }

      picks.set(btn.user.id, choice);
      if (picks.size < 2) {
        await btn.reply({ content: `Locked in ${choice.emoji} **${choice.label}**! Waiting for opponent...`, ephemeral: true });
        return;
      }

      const p1 = picks.get(challenger.id);
      const p2 = picks.get(opponent.id);
      let result;
      let color = 'info';
      if (p1.id === p2.id) {
        result = "It's a **Tie**!";
        color = 'warning';
      } else if (p1.beats === p2.id) {
        result = `**${challenger.username} Wins!** 🎉`;
        color = 'success';
      } else {
        result = `**${opponent.username} Wins!** 🎉`;
        color = 'success';
      }

      collector.stop('done');
      await btn.update({
        embeds: [
          createEmbed({
            title: '🪨📄✂️ Rock Paper Scissors — Result',
            description: `${challenger}: ${p1.emoji} **${p1.label}**\n${opponent}: ${p2.emoji} **${p2.label}**\n\n${result}`,
            color,
          }),
        ],
        components: [],
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'done') return;
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '⏰ Game Timed Out', description: 'Nobody finished in time.', color: 'warning' })],
        components: [],
      }).catch(() => {});
    });
  },
};
