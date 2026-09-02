const { ChannelType } = require('discord.js');

const PLUGIN_NAME = 'github-relay';

function parseGitHubMessage(content) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);

  let repo = null;
  let branch = null;
  let author = null;
  let commitLines = [];

  for (const line of lines) {
    const repoMatch = line.match(/\[([^\]]+):([^\]]+)\]/);
    if (repoMatch) {
      repo = repoMatch[1];
      branch = repoMatch[2];
      continue;
    }

    const commitMatch = line.match(/^([0-9a-f]{7,40})\s+(.+?)\s*-\s*(.+)$/);
    if (commitMatch) {
      commitLines.push({
        hash: commitMatch[1],
        message: commitMatch[2],
        author: commitMatch[3]
      });
      continue;
    }

    if (line.match(/^GitHub/i) || line === 'APP') continue;
    if (line.match(/^\d{2}\/\d{2}\/\d{4}/)) continue;
    if (line.match(/^\d+ new commits?$/i)) continue;

    const timeMatch = line.match(/^—\s*\d{2}\/\d{2}\/\d{4}/);
    if (timeMatch) continue;

    if (!repo && !author && !line.match(/^[\d\s\-:,\/]+$/) && line.length > 2) {
      author = line;
    }
  }

  if (!repo || !branch) return null;

  if (commitLines.length > 0 && !author) {
    author = commitLines[0].author;
  }

  return { repo, branch, author: author || 'unknown', commits: commitLines };
}

function buildChannelName(org, repo, branch) {
  const safeRepo = repo.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const safeBranch = branch.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return `\ud83d\udcc1\u30fbgithub-${org}-${safeRepo}-${safeBranch}`;
}

module.exports = {
  name: PLUGIN_NAME,
  version: '1.0.0',

  async load(api) {
    const config = api.config;
    const webhookChannelId = config.get('plugins.github-relay.webhook_channel_id', '1544561624722047046');
    const categoryId = config.get('plugins.github-relay.category_id', '1501322337528844358');
    const org = config.get('plugins.github-relay.org', 'alrigroup');

    api.log.info('info', `Watching channel ${webhookChannelId}`);

    api.registerEvent('messageCreate', async (message) => {
      try {
        if (message.channel.id !== webhookChannelId) return;
        if (message.author?.bot && !message.webhookId) return;

        const parsed = parseGitHubMessage(message.content);
        if (!parsed) {
          api.log.warn('warn', 'Could not parse message');
          return;
        }

        api.log.info('info', `Parsed: ${parsed.repo}:${parsed.branch} by ${parsed.author} (${parsed.commits.length} commits)`);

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
            api.log.info('info', `Created channel: ${channelName}`);
          } catch (err) {
            api.log.error('error', `Failed to create channel: ${err.message}`);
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
          api.log.error('error', `Failed to send embed: ${err.message}`);
          return;
        }

        try {
          await message.delete();
          api.log.info('info', `Deleted original message`);
        } catch (err) {
          api.log.warn('warn', `Could not delete original message: ${err.message}`);
        }

      } catch (err) {
        api.log.error('error', `Error: ${err.message}`);
      }
    });

    api.registerCommand('ghset', async (message, args) => {
      if (args[0] === 'channel' && args[1]) {
        config.set('plugins.github-relay.webhook_channel_id', args[1]);
        await message.reply(`Webhook channel set to <#${args[1]}>`);
      } else if (args[0] === 'category' && args[1]) {
        config.set('plugins.github-relay.category_id', args[1]);
        await message.reply(`Category set to <#${args[1]}>`);
      } else if (args[0] === 'org' && args[1]) {
        config.set('plugins.github-relay.org', args[1]);
        await message.reply(`Org set to ${args[1]}`);
      } else {
        await message.reply('Usage: `.ghset channel <id>` | `.ghset category <id>` | `.ghset org <name>`');
      }
    }, { description: 'Configure github-relay', usage: '.ghset channel <id>', permissions: ['MANAGE_GUILD'] });

    api.log.info('info', 'Plugin loaded');
  },

  async unload(api) {
    api.log.info('info', 'Plugin unloaded');
  }
};
