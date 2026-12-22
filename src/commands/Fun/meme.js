import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import axios from 'axios';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const FALLBACK_JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs!',
  'A SQL query walks into a bar, walks up to two tables and asks: "Can I join you?"',
  'My code works, and I have no idea why. My code breaks, and I have no idea why.',
  'Debugging: Being the detective in a crime movie where you are also the murderer.',
];

async function fetchMemeEmbed() {
  try {
    const res = await axios.get('https://meme-api.com/gimme', { timeout: 5000 });
    const data = res.data;
    if (data && !data.nsfw && data.url) {
      return createEmbed({
        title: data.title || '😂 Fresh Meme',
        url: data.postLink || null,
        image: data.url,
        color: 'primary',
        footer: `r/${data.subreddit || 'memes'} • 👍 ${data.ups ?? 0}`,
      });
    }
  } catch {
    // Fall back to curated joke if API is unreachable
  }

  const joke = FALLBACK_JOKES[Math.floor(Math.random() * FALLBACK_JOKES.length)];
  return createEmbed({
    title: '😂 Quick Joke',
    description: joke,
    color: 'info',
  });
}

export default {
  data: new SlashCommandBuilder()
    .setName('meme')
    .setDescription('Get a fresh random meme (with Next Meme button)!'),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('meme_next').setLabel('Next Meme').setEmoji('😂').setStyle(ButtonStyle.Primary)
    );

    const embed = await fetchMemeEmbed();
    await InteractionHelper.safeEditReply(interaction, {
      embeds: [embed],
      components: [row],
    });
    const msg = await interaction.fetchReply();

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 120_000,
    });

    collector.on('collect', async (btn) => {
      await btn.deferUpdate();
      const nextEmbed = await fetchMemeEmbed();
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [nextEmbed],
        components: [row],
      });
    });

    collector.on('end', async () => {
      await InteractionHelper.safeEditReply(interaction, { components: [] }).catch(() => {});
    });
  },
};
