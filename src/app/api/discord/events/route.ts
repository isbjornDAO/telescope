import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { env, serverFeatures } from "@/env";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const DISCORD_API_URL = "https://discord.com/api/v10";

// In-memory cache
let cachedEvents: { events: unknown[]; guildsCount: number } | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds

interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

interface DiscordScheduledEvent {
  id: string;
  guild_id: string;
  channel_id: string | null;
  creator_id: string;
  name: string;
  description: string;
  scheduled_start_time: string;
  scheduled_end_time: string | null;
  privacy_level: number;
  status: number;
  entity_type: number;
  entity_id: string | null;
  entity_metadata: {
    location?: string;
  } | null;
  creator?: {
    id: string;
    username: string;
    discriminator: string;
    avatar: string | null;
  };
  user_count?: number;
  image?: string | null;
}

export async function GET() {
  // No bot key: Discord is switched off, and the calendar shows everything else.
  if (!serverFeatures().discordBot) return NextResponse.json({ events: [], guildsCount: 0 });

  try {
    // Check cache first
    const now = Date.now();
    if (cachedEvents && (now - cacheTimestamp) < CACHE_DURATION) {
      return NextResponse.json(cachedEvents);
    }
    // Get the current session (optional for this endpoint now)
    const session = await getServerSession(authOptions);

    // Fetch ALL guilds where the bot is present
    const botGuildsResponse = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: {
        Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
      },
    });

    if (!botGuildsResponse.ok) {
      // No Discord is not a broken calendar: the trips still show. The log says why.
      console.error("Discord did not list the bot's servers:", botGuildsResponse.status);
      return NextResponse.json({ events: [], guildsCount: 0 });
    }

    const botGuilds: DiscordGuild[] = await botGuildsResponse.json();

    // Fetch events from ALL guilds where the bot is present
    // Add delay helper to avoid rate limiting
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const allEvents: Array<DiscordScheduledEvent & { guildName: string; guildIcon: string | null }> = [];

    for (let i = 0; i < botGuilds.length; i++) {
      const guild = botGuilds[i];

      try {
        const eventsResponse = await fetch(
          `${DISCORD_API_URL}/guilds/${guild.id}/scheduled-events?with_user_count=true`,
          {
            headers: {
              Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            },
          }
        );

        if (eventsResponse.ok) {
          const guildEvents: DiscordScheduledEvent[] = await eventsResponse.json();

          // Add guild info to each event
          allEvents.push(
            ...guildEvents.map(event => ({
              ...event,
              guildName: guild.name,
              guildIcon: guild.icon,
            }))
          );
        } else if (eventsResponse.status === 429) {
          // Rate limited - get retry after time
          const retryAfter = eventsResponse.headers.get('Retry-After');
          const waitTime = retryAfter ? parseFloat(retryAfter) * 1000 : 1000;
          await delay(waitTime);
          // Retry this guild
          i--;
          continue;
        }

        // Add a small delay between requests to avoid rate limiting
        if (i < botGuilds.length - 1) {
          await delay(500); // 500ms delay between guilds
        }
      } catch (error) {
        console.error(`❌ Error fetching events from ${guild.name}:`, error);
      }
    }


    // Fetch invite links for each guild (with rate limit handling)
    const guildInvites = new Map<string, string>();
    for (let i = 0; i < botGuilds.length; i++) {
      const guild = botGuilds[i];

      try {
        // Try to get guild invites
        const invitesResponse = await fetch(
          `${DISCORD_API_URL}/guilds/${guild.id}/invites`,
          {
            headers: {
              Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            },
          }
        );

        if (invitesResponse.ok) {
          const invites = (await invitesResponse.json()) as Array<{ code: string; max_age: number }>;
          if (invites.length > 0) {
            // Use the first permanent invite, or any invite
            const permanentInvite = invites.find(inv => inv.max_age === 0) || invites[0];
            guildInvites.set(guild.id, `https://discord.gg/${permanentInvite.code}`);
          }
        } else if (invitesResponse.status === 429) {
          // Rate limited
          const retryAfter = invitesResponse.headers.get('Retry-After');
          const waitTime = retryAfter ? parseFloat(retryAfter) * 1000 : 1000;
          await delay(waitTime);
          i--;
          continue;
        }

        // Add delay between invite requests
        if (i < botGuilds.length - 1) {
          await delay(300);
        }
      } catch {
      }
    }

    // Transform to frontend-friendly format and sort chronologically
    const transformedEvents = allEvents
      .filter(event => event.status !== 3 && event.status !== 4)
      .map(event => {
        const guildIconUrl = event.guildIcon
          ? `https://cdn.discordapp.com/icons/${event.guild_id}/${event.guildIcon}.png`
          : null;

        return {
          id: event.id,
          name: event.name,
          description: event.description || "",
          scheduledStartTime: event.scheduled_start_time,
          scheduledEndTime: event.scheduled_end_time,
          guildId: event.guild_id,
          guildName: event.guildName,
          guildIcon: guildIconUrl,
          guildInvite: guildInvites.get(event.guild_id),
          creator: event.creator,
          location: event.entity_metadata?.location,
          userCount: event.user_count,
          status: event.status,
        };
      })
      .sort((a, b) => new Date(a.scheduledStartTime).getTime() - new Date(b.scheduledStartTime).getTime());

    const response = {
      events: transformedEvents,
      guildsCount: botGuilds.length,
    };

    // Update cache
    cachedEvents = response;
    cacheTimestamp = Date.now();

    return NextResponse.json(response);

  } catch (error) {
    console.error("\n❌ ERROR IN DISCORD EVENTS API:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });

    // Discord not answering is not a broken calendar. The log above says why.
    return NextResponse.json({ events: [], guildsCount: 0 });
  }
}
