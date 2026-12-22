import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const TRUTHS = [
  'What is the most embarrassing thing you have ever done in a voice call?',
  'Who in this server makes you laugh the most?',
  'What is one game you secretly rage-quit the hardest on?',
  'What is the weirdest food combination you actually enjoy?',
  'Have you ever pretended your mic was muted when it was not?',
  'What is your most-played song this month?',
  'If you could delete one app from your phone forever, which one?',
  'What is a skill you wish you could learn overnight?',
];

const DARES = [
  'Send the last photo in your camera roll (keep it SFW) or describe it honestly!',
  'Type your next 3 messages in this chat using ONLY emojis.',
  'Change your server nickname to "Red Bull Fan #1" for 10 minutes.',
  'Compliment the person who sent a message right before you.',
  'Send a voice message or say "Vanakkam guys" in voice chat.',
  'Describe your favorite movie using only 3 words.',
  'Share your honest opinion about pineapple on pizza in 1 sentence.',
  'Tag a random friend in this server and wish them good luck today!',
];

function buildButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('tod_truth').setLabel('Truth').setEmoji('💬').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('tod_dare').setLabel('Dare').setEmoji('🔥').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('tod_random').setLabel('Random').setEmoji('🎲').setStyle(ButtonStyle.Secondary)
  );
}

function pickPrompt(mode) {
  const actual = mode === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : mode;
  const list = actual === 'truth' ? TRUTHS : DARES;
  return {
    type: actual === 'truth' ? '💬 TRUTH' : '🔥 DARE',
    color: actual === 'truth' ? 'info' : 'error',
    text: list[Math.floor(Math.random() * list.length)],
  };
}

export default {
  data: new SlashCommandBuilder()
    .setName('truthordare')
    .setDescription('Play Truth or Dare with friends!')
    .addStringOption((opt) =>
      opt
        .setName('choice')
        .setDescription('Pick Truth, Dare, or Random')
        .addChoices(
          { name: 'Truth', value: 'truth' },
          { name: 'Dare', value: 'dare' },
          { name: 'Random', value: 'random' }
        )
        .setRequired(false)
    ),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const choice = interaction.options.getString('choice') || 'random';
    const first = pickPrompt(choice);

    await InteractionHelper.safeEditReply(interaction, {
      embeds: [
        createEmbed({
          title: first.type,
          description: `**For ${interaction.user}:**\n${first.text}`,
          color: first.color,
          footer: 'Anyone can click a button below for the next round!',
        }),
      ],
      components: [buildButtons()],
    });
    const msg = await interaction.fetchReply();

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 180_000,
    });

    collector.on('collect', async (btn) => {
      const mode = btn.customId.replace('tod_', '');
      const next = pickPrompt(mode);
      await btn.update({
        embeds: [
          createEmbed({
            title: next.type,
            description: `**For ${btn.user}:**\n${next.text}`,
            color: next.color,
            footer: 'Click Truth, Dare, or Random for another round!',
          }),
        ],
        components: [buildButtons()],
      });
    });

    collector.on('end', async () => {
      await InteractionHelper.safeEditReply(interaction, { components: [] }).catch(() => {});
    });
  },
};
