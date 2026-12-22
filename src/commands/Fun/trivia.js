import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const QUESTIONS = [
  {
    q: 'Which programming language is Discord.js written for?',
    options: ['Python', 'JavaScript / Node.js', 'Java', 'Ruby'],
    answer: 1,
    category: 'Tech',
  },
  {
    q: 'In GTA San Andreas, what is the name of CJ’s home neighborhood?',
    options: ['Vice Beach', 'Grove Street', 'Sandy Shores', 'Broker'],
    answer: 1,
    category: 'Gaming',
  },
  {
    q: 'Which planet in our solar system has the most moons?',
    options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    answer: 1,
    category: 'Science',
  },
  {
    q: 'What does HTTP stand for?',
    options: [
      'HyperText Transfer Protocol',
      'High Transmission Text Process',
      'Hyperlink Terminal Transfer Path',
      'Host Text Transport Protocol',
    ],
    answer: 0,
    category: 'Tech',
  },
  {
    q: 'Which game features the battle royale map "Erangel"?',
    options: ['Fortnite', 'Apex Legends', 'PUBG / BGMI', 'Call of Duty: Warzone'],
    answer: 2,
    category: 'Gaming',
  },
  {
    q: 'Who directed the movie "Inception"?',
    options: ['James Cameron', 'Christopher Nolan', 'Steven Spielberg', 'Denis Villeneuve'],
    answer: 1,
    category: 'Movies',
  },
  {
    q: 'Which element has the chemical symbol "Au"?',
    options: ['Silver', 'Aluminum', 'Gold', 'Argon'],
    answer: 2,
    category: 'Science',
  },
  {
    q: 'In Minecraft, which mob explodes when it gets close to you?',
    options: ['Enderman', 'Skeleton', 'Creeper', 'Ghast'],
    answer: 2,
    category: 'Gaming',
  },
  {
    q: 'What is the fastest land animal in the world?',
    options: ['Lion', 'Cheetah', 'Pronghorn', 'Greyhound'],
    answer: 1,
    category: 'General',
  },
  {
    q: 'Which company developed Valorant?',
    options: ['Valve', 'Epic Games', 'Riot Games', 'Ubisoft'],
    answer: 2,
    category: 'Gaming',
  },
];

const LABELS = ['A', 'B', 'C', 'D'];

export default {
  data: new SlashCommandBuilder()
    .setName('trivia')
    .setDescription('Answer a quick multiple-choice trivia question!'),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const item = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    const optionsText = item.options.map((o, i) => `**${LABELS[i]}.** ${o}`).join('\n');

    const row = new ActionRowBuilder().addComponents(
      LABELS.map((lbl, i) =>
        new ButtonBuilder()
          .setCustomId(`trivia_${i}`)
          .setLabel(lbl)
          .setStyle(ButtonStyle.Primary)
      )
    );

    await InteractionHelper.safeEditReply(interaction, {
      embeds: [
        createEmbed({
          title: `🧠 Trivia (${item.category})`,
          description: `**${item.q}**\n\n${optionsText}\n\n*You have 25 seconds!*`,
          color: 'info',
        }),
      ],
      components: [row],
    });
    const msg = await interaction.fetchReply();

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 25_000,
    });

    collector.on('collect', async (btn) => {
      if (btn.user.id !== interaction.user.id) {
        await btn.reply({ content: 'Start your own trivia with `/trivia`!', ephemeral: true });
        return;
      }

      const picked = parseInt(btn.customId.replace('trivia_', ''), 10);
      const isCorrect = picked === item.answer;
      collector.stop('done');

      await btn.update({
        embeds: [
          createEmbed({
            title: isCorrect ? '✅ Correct!' : '❌ Wrong!',
            description: `**${item.q}**\n\nYour answer: **${LABELS[picked]}. ${item.options[picked]}**\nCorrect answer: **${LABELS[item.answer]}. ${item.options[item.answer]}**`,
            color: isCorrect ? 'success' : 'error',
          }),
        ],
        components: [],
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'done') return;
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [
          createEmbed({
            title: '⏰ Time Up!',
            description: `**${item.q}**\n\nCorrect answer: **${LABELS[item.answer]}. ${item.options[item.answer]}**`,
            color: 'warning',
          }),
        ],
        components: [],
      }).catch(() => {});
    });
  },
};
