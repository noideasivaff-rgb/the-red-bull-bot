import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every((cell) => cell !== null) ? 'DRAW' : null;
}

function buildRows(board, disabled = false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const val = board[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`ttt_${idx}`)
          .setLabel(val ? val : '·')
          .setStyle(
            val === 'X'
              ? ButtonStyle.Danger
              : val === 'O'
                ? ButtonStyle.Primary
                : ButtonStyle.Secondary
          )
          .setDisabled(disabled || val !== null)
      );
    }
    rows.push(row);
  }
  return rows;
}

function pickBotMove(board) {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  // Win or block if possible
  for (const mark of ['O', 'X']) {
    for (const idx of empty) {
      const copy = [...board];
      copy[idx] = mark;
      if (checkWinner(copy) === mark) return idx;
    }
  }
  if (board[4] === null) return 4;
  return empty[Math.floor(Math.random() * empty.length)];
}

export default {
  data: new SlashCommandBuilder()
    .setName('ttt')
    .setDescription('Play Tic-Tac-Toe against the bot or a friend!')
    .addUserOption((opt) =>
      opt.setName('opponent').setDescription('Friend to play with (leave empty to play vs Bot)').setRequired(false)
    ),
  category: 'Fun',

  async execute(interaction) {
    await InteractionHelper.safeDefer(interaction);

    const playerX = interaction.user;
    const opponent = interaction.options.getUser('opponent');
    const vsBot = !opponent || opponent.id === interaction.client.user.id;

    if (opponent && opponent.bot && opponent.id !== interaction.client.user.id) {
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '❌ Invalid Opponent', description: 'You cannot play against another bot!', color: 'error' })],
      });
      return;
    }

    if (opponent && opponent.id === playerX.id) {
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '❌ Invalid Opponent', description: 'You cannot play against yourself!', color: 'error' })],
      });
      return;
    }

    const board = Array(9).fill(null);
    let turn = 'X';
    const playerO = vsBot ? interaction.client.user : opponent;

    const getStatusDesc = (winner) => {
      if (winner === 'X') return `❌ **${playerX.username}** wins! 🎉`;
      if (winner === 'O') return `⭕ **${vsBot ? 'Bot' : playerO.username}** wins! 🎉`;
      if (winner === 'DRAW') return `🤝 It's a **Draw**!`;
      const currentName = turn === 'X' ? playerX.username : vsBot ? 'Bot' : playerO.username;
      return `❌ ${playerX.username}  vs  ⭕ ${vsBot ? 'Bot' : playerO.username}\n\nCurrent turn: **${currentName}** (${turn === 'X' ? '❌' : '⭕'})`;
    };

    await InteractionHelper.safeEditReply(interaction, {
      embeds: [createEmbed({ title: '🎮 Tic-Tac-Toe', description: getStatusDesc(null), color: 'primary' })],
      components: buildRows(board),
    });
    const msg = await interaction.fetchReply();

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 120_000,
    });

    collector.on('collect', async (btn) => {
      const expectedUserId = turn === 'X' ? playerX.id : playerO.id;
      if (btn.user.id !== expectedUserId) {
        await btn.reply({ content: 'Wait for your turn (or start your own game with `/ttt`)!', ephemeral: true });
        return;
      }

      const idx = parseInt(btn.customId.replace('ttt_', ''), 10);
      if (board[idx] !== null) return;

      board[idx] = turn;
      let winner = checkWinner(board);

      if (!winner && vsBot) {
        const botIdx = pickBotMove(board);
        if (botIdx !== undefined) {
          board[botIdx] = 'O';
          winner = checkWinner(board);
        }
        turn = 'X';
      } else if (!winner) {
        turn = turn === 'X' ? 'O' : 'X';
      }

      if (winner) {
        collector.stop('done');
        await btn.update({
          embeds: [
            createEmbed({
              title: '🎮 Tic-Tac-Toe — Game Over',
              description: getStatusDesc(winner),
              color: winner === 'DRAW' ? 'warning' : 'success',
            }),
          ],
          components: buildRows(board, true),
        });
        return;
      }

      await btn.update({
        embeds: [createEmbed({ title: '🎮 Tic-Tac-Toe', description: getStatusDesc(null), color: 'primary' })],
        components: buildRows(board),
      });
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'done') return;
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [createEmbed({ title: '⏰ Tic-Tac-Toe Timed Out', description: 'Game ended due to inactivity.', color: 'warning' })],
        components: buildRows(board, true),
      }).catch(() => {});
    });
  },
};
