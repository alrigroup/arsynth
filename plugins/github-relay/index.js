const { ChannelType } = require('discord.js');

const PLUGIN_NAME = 'github-relay';

function parseEmbed(message) {
  const embed = message.embeds[0];
  if (!embed) return null;

  const title = embed.title || '';
  const titleMatch = title.match(/\[([^\]]+):([^\]]+)\]/);
  if (!titleMatch) return null;

  const repo = titleMatch[1];
  const branch = titleMatch[2];

  const commits = [];
  const descLines = (embed.description || '').split('\n');
  for (const line of descLines) {
    const commitMatch = line.match(/\[`([0-9a-f]{7,40})`\]\(([^)]+)\)\s*(.+)/);
    if (commitMatch) {
      const parts = commitMatch[3].split(' - ');
      const msg = parts.slice(0, -1).join(' - ').trim();
      const author = parts[parts.length - 1]?.trim() || '';
      commits.push({ hash: commitMatch[1], url: commitMatch[2], message: msg, author });
    }
  }

  const author = embed.author?.name || (commits[0]?.author) || 'unknown';

  return { repo, branch, author, commits, url: embed.url };
}

function buildChannelName(org, repo, branch) {
  const safeRepo = repo.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const safeBranch = branch.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return `\ud83d\udcc1\u30fbgithub-${org}-${safeRepo}-${safeBranch}`;
}

module.exports = {
  name: PLUGIN_NAME,
  version: '1.0.0',

  async onLoad(api) {
    const config = api.config;
    const webhookChannelId = config.get('plugins.github-relay.webhook_channel_id', null);
    const categoryId = config.get('plugins.github-relay.category_id', null);
    const org = config.get('plugins.github-relay.org', 'alrigroup');

    if (webhookChannelId && !/^\d{17,20}$/.test(webhookChannelId)) {
      throw new Error('github-relay webhook_channel_id must be a Discord snowflake');
    }
    if (categoryId && !/^\d{17,20}$/.test(categoryId)) {
      throw new Error('github-relay category_id must be a Discord snowflake');
    }
    if (!/^[A-Za-z0-9_-]{1,39}$/.test(org)) {
      throw new Error('github-relay org is invalid');
    }

    api.log('info', webhookChannelId ? `Watching channel ${webhookChannelId}` : 'Webhook channel is not configured');

    api.registerEvent('messageCreate', async (message) => {
      try {
        if (message.channel.id !== webhookChannelId) return;
        if (message.author?.bot && !message.webhookId) return;

        const parsed = parseEmbed(message);
        if (!parsed) {
          api.log('warn', `Could not parse embed title: "${message.embeds[0]?.title}"`);
          return;
        }

        api.log('info', `Parsed: ${parsed.repo}:${parsed.branch} by ${parsed.author} (${parsed.commits.length} commits)`);

        const channelName = buildChannelName(org, parsed.repo, parsed.branch);

        let targetChannel = message.guild.channels.cache.find(
          ch => ch.name === channelName && ch.parentId === categoryId
        );

        if (!targetChannel) {
          try {
            targetChannel = await message.guild.channels.create({
              name: channelName,
              type: ChannelType.GuildText,
              parent: categoryId,
              reason: `GitHub relay for ${parsed.repo}:${parsed.branch}`
            });
            api.log('info', `Created channel: ${channelName}`);
          } catch (err) {
            api.log('error', `Failed to create channel: ${err.message}`);
            return;
          }
        }

        const commitList = parsed.commits.map(c =>
          `\`${c.hash}\` ${c.message} - ${c.author}`
        ).join('\n');

        const repoUrl = `https://github.com/${org}/${parsed.repo}`;

        const embed = {
          color: 0x2ea043,
          author: {
            name: parsed.author,
            icon_url: 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png'
          },
          description: `**[${parsed.repo}:${parsed.branch}]** ${parsed.commits.length} new commit${parsed.commits.length !== 1 ? 's' : ''}\n\n${commitList}`,
          url: repoUrl,
          footer: {
            text: 'GitHub'
          },
          timestamp: new Date().toISOString()
        };

        try {
          await targetChannel.send({ embeds: [embed] });
        } catch (err) {
          api.log('error', `Failed to send embed: ${err.message}`);
          return;
        }

        try {
          await message.delete();
          api.log('info', `Deleted original message`);
        } catch (err) {
          api.log('warn', `Could not delete original message: ${err.message}`);
        }

      } catch (err) {
        api.log('error', `Error: ${err.message}`);
      }
    });

    api.registerCommand('ghset', async (message, args) => {
      const [setting, value] = args;
      if ((setting === 'channel' || setting === 'category') && value) {
        if (!/^\d{17,20}$/.test(value)) {
          return message.reply('Discord channel/category IDs must be valid snowflakes.');
        }
        const key = setting === 'channel' ? 'webhook_channel_id' : 'category_id';
        config.set(`plugins.github-relay.${key}`, value);
        await message.reply(`${setting === 'channel' ? 'Webhook channel' : 'Category'} set to <#${value}>`);
      } else if (setting === 'org' && value) {
        if (!/^[A-Za-z0-9_-]{1,39}$/.test(value)) {
          return message.reply('GitHub organization name is invalid.');
        }
        config.set('plugins.github-relay.org', value);
        await message.reply(`Org set to ${value}`);
      } else {
        await message.reply('Usage: `.ghset channel <id>` | `.ghset category <id>` | `.ghset org <name>`');
      }
    }, { description: 'Configure github-relay', usage: '.ghset channel <id>', permissions: ['ManageGuild'] });

    api.log('info', 'Plugin loaded');
  },

  async onUnload(api) {
    api.log('info', 'Plugin unloaded');
  }
};
