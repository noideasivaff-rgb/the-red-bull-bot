import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from 'discord.js';
import { createEmbed, warningEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';
import { handleInteractionError } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const MAX_HP = 100;
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function hpBar(hp) {
  const clamped = Math.max(0, Math.min(MAX_HP, hp));
  const filled = Math.round((clamped / MAX_HP) * 10);
  const color = clamped > 50 ? '🟩' : clamped > 25 ? '🟨' : '🟥';
  return `${color.repeat(filled)}${'⬜'.repeat(10 - filled)} **${clamped}/${MAX_HP} HP**`;
}

function buildButtons(healsLeft, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('fight_attack')
      .setLabel('Attack')
      .setEmoji('⚔️')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('fight_heavy')
      .setLabel('Heavy Strike')
      .setEmoji('⚡')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('fight_defend')
      .setLabel('Defend')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('fight_heal')
      .setLabel(`Heal (${healsLeft})`)
      .setEmoji('💊')
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled || healsLeft <= 0)
  );
}

function resolveTurn(action, actor, target) {
  let text = '';
  const wasDefending = target.defending;
  target.defending = false;

  if (action === 'attack') {
    let dmg = rand(14, 24);
    if (wasDefending) dmg = Math.max(3, Math.round(dmg * 0.4));
    target.hp = Math.max(0, target.hp - dmg);
    text = `⚔️ **${actor.name}** slashes **${target.name}** for **${dmg} DMG**${wasDefending ? ' *(blocked!)*' : ''}!`;
  } else if (action === 'heavy') {
    if (Math.random() < 0.7) {
      let dmg = rand(25, 38);
      if (wasDefending) dmg = Math.max(5, Math.round(dmg * 0.4));
      target.hp = Math.max(0, target.hp - dmg);
      text = `⚡ **${actor.name}** lands a **HEAVY STRIKE** on **${target.name}** for **${dmg} DMG**${wasDefending ? ' *(blocked!)*' : ''}!`;
    } else {
      text = `💨 **${actor.name}** swung a Heavy Strike and **MISSED**!`;
    }
  } else if (action === 'defend') {
    actor.defending = true;
    const counter = rand(6, 12);
    target.hp = Math.max(0, target.hp - counter);
    text = `🛡️ **${actor.name}** raises their shield (+60% defense) & counters for **${counter} DMG**!`;
  } else if (action === 'heal') {
    if (actor.heals > 0) {
      actor.heals -= 1;
      const heal = rand(16, 26);
      actor.hp = Math.min(MAX_HP, actor.hp + heal);
      text = `💊 **${actor.name}** drinks a Red Bull and recovers **+${heal} HP**!`;
    }
  }

  return text;
}

function pickBotAction(botState) {
  if (botState.hp <= 35 && botState.heals > 0 && Math.random() < 0.65) return 'heal';
  const roll = Math.random();
  if (roll < 0.45) return 'attack';
  if (roll < 0.75) return 'heavy';
  return 'defend';
}

export default {
  data: new SlashCommandBuilder()
    .setName('fight')
    .setDescription('Interactive turn-based 1v1 RPG battle with HP bars & action buttons!')
    .addUserOption((option) =>
      option
        .setName('opponent')
        .setDescription('Friend to fight (leave empty to fight The Red Bull Bot!)')
        .setRequired(false)
    ),
  category: 'Fun',

  async execute(interaction) {
    try {
      await InteractionHelper.safeDefer(interaction);

      const challenger = interaction.user;
      const opponent = interaction.options.getUser('opponent');
      const vsBot = !opponent || opponent.id === interaction.client.user.id;

      if (opponent && opponent.id === challenger.id) {
        const embed = warningEmbed(
          `**${challenger.username}**, you can't fight yourself!`,
          '⚔️ Invalid Challenge'
        );
        return await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
      }

      if (opponent && opponent.bot && opponent.id !== interaction.client.user.id) {
        const embed = warningEmbed(
          'You can only fight real players or **The Red Bull Bot**!',
          '⚔️ Invalid Opponent'
        );
        return await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
      }

      const p1 = {
        id: challenger.id,
        name: challenger.username,
        hp: MAX_HP,
        heals: 2,
        defending: false,
      };
      const p2 = {
        id: vsBot ? interaction.client.user.id : opponent.id,
        name: vsBot ? 'The Red Bull Bot' : opponent.username,
        hp: MAX_HP,
        heals: 2,
        defending: false,
      };

      let turn = 0; // 0 = p1, 1 = p2
      const logs = [`💥 **${p1.name}** challenges **${p2.name}** to an Arena Duel!`];

      const renderEmbed = (winner = null) => {
        const active = turn === 0 ? p1 : p2;
        const recentLogs = logs.slice(-5).join('\n');
        const statusLine = winner
          ? `\n\n🏆 **${winner.name} WINS THE DUEL!** 🎉`
          : `\n\n🎯 **${active.name}'s Turn** — Choose your move below!`;

        return createEmbed({
          title: winner ? '🏆 Arena Battle — Victory!' : '⚔️ Arena Battle',
          description: `${recentLogs}${statusLine}`,
          color: winner ? 'success' : 'primary',
          fields: [
            { name: `🔴 ${p1.name}`, value: `${hpBar(p1.hp)}\n💊 Heals: ${p1.heals}`, inline: true },
            { name: `🔵 ${p2.name}`, value: `${hpBar(p2.hp)}\n💊 Heals: ${p2.heals}`, inline: true },
          ],
        });
      };

      await InteractionHelper.safeEditReply(interaction, {
        embeds: [renderEmbed()],
        components: [buildButtons(p1.heals)],
      });
      const msg = await interaction.fetchReply();

      const collector = msg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 120_000,
      });

      collector.on('collect', async (btn) => {
        const active = turn === 0 ? p1 : p2;
        const defender = turn === 0 ? p2 : p1;

        if (btn.user.id !== active.id) {
          await btn.reply({ content: `It's **${active.name}**'s turn!`, ephemeral: true });
          return;
        }

        const action = btn.customId.replace('fight_', '');
        logs.push(resolveTurn(action, active, defender));

        if (defender.hp <= 0) {
          collector.stop('done');
          await btn.update({
            embeds: [renderEmbed(active)],
            components: [buildButtons(0, true)],
          });
          return;
        }

        if (vsBot) {
          const botAction = pickBotAction(p2);
          logs.push(resolveTurn(botAction, p2, p1));

          if (p1.hp <= 0) {
            collector.stop('done');
            await btn.update({
              embeds: [renderEmbed(p2)],
              components: [buildButtons(0, true)],
            });
            return;
          }

          turn = 0;
          await btn.update({
            embeds: [renderEmbed()],
            components: [buildButtons(p1.heals)],
          });
          return;
        }

        turn = turn === 0 ? 1 : 0;
        const nextFighter = turn === 0 ? p1 : p2;
        await btn.update({
          embeds: [renderEmbed()],
          components: [buildButtons(nextFighter.heals)],
        });
      });

      collector.on('end', async (_, reason) => {
        if (reason === 'done') return;
        await InteractionHelper.safeEditReply(interaction, {
          embeds: [
            createEmbed({
              title: '⏰ Duel Timed Out',
              description: `${logs.slice(-3).join('\n')}\n\nBattle ended due to inactivity.`,
              color: 'warning',
            }),
          ],
          components: [buildButtons(0, true)],
        }).catch(() => {});
      });

      logger.debug(`Interactive fight started between ${p1.id} and ${p2.id}`);
    } catch (error) {
      logger.error('Fight command error:', error);
      await handleInteractionError(interaction, error, {
        commandName: 'fight',
        source: 'fight_command',
      });
    }
  },
};
