// The AlmaEd YouTube channel's Live Streaming API: each class is an unlisted live broadcast that a
// teacher's OBS streams into, and YouTube keeps it as a video when the stream stops. Plain fetch,
// no SDK. Docs: developers.google.com/youtube/v3/live. Every call here costs 1 quota unit (of
// 10,000 a day), so a class start (broadcast insert + bind + a videos check) is about 3.
//
// Never log access tokens, refresh tokens or stream keys: errors carry only YouTube's reason.
const API = 'https://www.googleapis.com/youtube/v3';
export const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube';

export class YouTubeError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    message: string,
  ) {
    super(message);
  }
}

export type StreamInfo = { id: string; key: string; server: string };
export type VideoInfo = { privacyStatus: string; actualStartTime?: string; actualEndTime?: string };

/** Recordings must say on purpose whether they are made for kids (YT_MADE_FOR_KIDS); no default. */
export function madeForKids(env = process.env.YT_MADE_FOR_KIDS) {
  if (env === 'true') return true;
  if (env === 'false') return false;
  throw new Error('YT_MADE_FOR_KIDS must be set to "true" or "false" before classes can be recorded.');
}

/**
 * A client for the channel whose refresh token `refreshToken()` returns (null: not connected).
 * Kept apart from the database so tests can hand it a token and a fake fetch.
 */
export function youtubeClient(refreshToken: () => Promise<string | null>, clientId: string, clientSecret: string) {
  let cached: { value: string; until: number } | null = null;

  async function accessToken() {
    if (cached && cached.until > Date.now()) return cached.value;
    const refresh = await refreshToken();
    if (!refresh) throw new YouTubeError(401, 'notConnected', 'The YouTube channel is not connected. Admin: Recordings → Connect.');
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: 'refresh_token' }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // invalid_grant: revoked, or expired after 7 days because the OAuth app is still "Testing".
      throw new YouTubeError(401, data.error ?? 'token', 'YouTube connection no longer works. Admin: Recordings → Reconnect.');
    }
    // Reused until a minute before it expires.
    cached = { value: data.access_token, until: Date.now() + (Number(data.expires_in ?? 3600) - 60) * 1000 };
    return cached.value;
  }

  async function call(method: string, path: string, query: Record<string, string>, body?: unknown) {
    const res = await fetch(`${API}${path}?${new URLSearchParams(query)}`, {
      method,
      headers: { Authorization: `Bearer ${await accessToken()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const reason: string = data?.error?.errors?.[0]?.reason ?? data?.error?.status ?? String(res.status);
      const message =
        reason === 'quotaExceeded' || reason === 'dailyLimitExceeded'
          ? 'YouTube’s daily API quota is used up. Classes can be recorded again after midnight Pacific time.'
          : reason === 'liveStreamingNotEnabled'
            ? 'Live streaming is not enabled on the AlmaEd YouTube channel yet (it takes 24 hours after the first Go live).'
            : `YouTube ${method} ${path} failed: ${reason}`;
      throw new YouTubeError(res.status, reason, message);
    }
    return data;
  }

  const streamInfo = (s: { id: string; cdn?: { ingestionInfo?: Record<string, string> } }): StreamInfo => ({
    id: s.id,
    key: s.cdn?.ingestionInfo?.streamName ?? '',
    server: s.cdn?.ingestionInfo?.rtmpsIngestionAddress || s.cdn?.ingestionInfo?.ingestionAddress || '',
  });

  return {
    /** A reusable stream (one per teacher): OBS keeps its key for every class. */
    async createStream(title: string): Promise<StreamInfo> {
      const s = await call('POST', '/liveStreams', { part: 'snippet,cdn,contentDetails' }, {
        snippet: { title },
        cdn: { frameRate: 'variable', ingestionType: 'rtmp', resolution: 'variable' },
        contentDetails: { isReusable: true },
      });
      return streamInfo(s);
    },

    async getStream(streamId: string): Promise<StreamInfo | null> {
      const data = await call('GET', '/liveStreams', { part: 'id,cdn', id: streamId });
      return data?.items?.[0] ? streamInfo(data.items[0]) : null;
    },

    deleteStream: (streamId: string) => call('DELETE', '/liveStreams', { id: streamId }),

    /** An unlisted broadcast that starts when OBS starts and ends (and is kept) when OBS stops. */
    async createBroadcast({ title, scheduledStartTime, now = new Date() }: { title: string; scheduledStartTime: Date; now?: Date }): Promise<string> {
      // YouTube rejects a start time in the past.
      const start = new Date(Math.max(scheduledStartTime.getTime(), now.getTime() + 60e3));
      const b = await call('POST', '/liveBroadcasts', { part: 'snippet,status,contentDetails' }, {
        snippet: { title, scheduledStartTime: start.toISOString() },
        // Hard-coded: recordings of minors are never public.
        status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: madeForKids() },
        contentDetails: {
          enableAutoStart: true,
          enableAutoStop: true,
          enableDvr: true,
          recordFromStart: true,
          enableEmbed: true,
          monitorStream: { enableMonitorStream: false },
        },
      });
      return b.id;
    },

    bindBroadcast: (broadcastId: string, streamId: string) =>
      call('POST', '/liveBroadcasts/bind', { id: broadcastId, part: 'id,contentDetails', streamId }),

    deleteBroadcast: (broadcastId: string) => call('DELETE', '/liveBroadcasts', { id: broadcastId }),

    /** Privacy and live times per video id; ids YouTube doesn't return (deleted) are missing from the map. */
    async getVideoInfo(ids: string[]): Promise<Map<string, VideoInfo>> {
      const out = new Map<string, VideoInfo>();
      for (let i = 0; i < ids.length; i += 50) {
        const data = await call('GET', '/videos', { part: 'status,liveStreamingDetails', id: ids.slice(i, i + 50).join(',') });
        for (const v of data?.items ?? []) {
          out.set(v.id, {
            privacyStatus: v.status?.privacyStatus ?? '',
            actualStartTime: v.liveStreamingDetails?.actualStartTime,
            actualEndTime: v.liveStreamingDetails?.actualEndTime,
          });
        }
      }
      return out;
    },

    /** The connected channel's name: also the cheapest check (1 unit) that the token still works. */
    async channelTitle(): Promise<string | null> {
      const data = await call('GET', '/channels', { part: 'snippet', mine: 'true' });
      return data?.items?.[0]?.snippet?.title ?? null;
    },
  };
}

export type YouTube = ReturnType<typeof youtubeClient>;

/**
 * Creates the broadcast and binds it to the teacher's stream. A broadcast that couldn't be bound,
 * or that YouTube reports as public, is deleted again, so nothing half-made stays on the channel.
 */
export async function createBoundBroadcast(yt: YouTube, opts: { title: string; scheduledStartTime: Date; streamId: string }) {
  const videoId = await yt.createBroadcast(opts);
  try {
    await yt.bindBroadcast(videoId, opts.streamId);
    const info = await yt.getVideoInfo([videoId]).catch(() => null); // best effort
    if (info?.get(videoId)?.privacyStatus === 'public') throw new Error('YouTube made the broadcast public, so it was deleted.');
    return videoId;
  } catch (err) {
    await yt.deleteBroadcast(videoId).catch(() => {});
    throw err;
  }
}
