/**
 * Centralized TypeScript interfaces for external API responses
 */

/**
 * Twitch API Types
 * @see https://dev.twitch.tv/docs/api
 */

export interface TwitchTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface TwitchStream {
  id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  game_id: string;
  game_name: string;
  type: string;
  title: string;
  viewer_count: number;
  started_at: string;
  language: string;
  thumbnail_url: string;
  tag_ids: string[];
  tags: string[];
}

export interface TwitchStreamsResponse {
  data: TwitchStream[];
  pagination: {
    cursor: string;
  };
}

export interface TwitchLiveStatus {
  isLive: boolean;
  title: string;
  viewerCount: number;
  startedAt: string;
  thumbnailUrl: string;
}

/**
 * Blizzard Hearthstone Battlegrounds API Types
 * @see https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData
 */

export interface BlizzardLeaderboardRow {
  rank: number;
  accountid: string;
  rating: number;
  lastRating?: number;
  region?: string;
}

export interface BlizzardLeaderboardData {
  leaderboard?: {
    rows?: BlizzardLeaderboardRow[];
  };
}

export interface BlizzardPlayerLive extends BlizzardLeaderboardRow {
  region: string;
}

/**
 * Supabase Database Types
 */

export interface LeaderboardHistoryRecord {
  accountId: string;
  rating: number;
  rank: number;
  region: string;
  created_at: string;
}
