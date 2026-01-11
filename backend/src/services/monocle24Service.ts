export interface Monocle24Config {
  streamUrl?: string; // Optional custom stream URL override
}

export interface StreamData {
  streamUrl: string;
  title: string;
}

export class Monocle24Service {
  /**
   * Get Monocle 24 radio stream data
   * Returns the stream URL for Monocle 24 radio station
   * Supports custom stream URLs or uses the default Monocle 24 stream
   */
  async getStreamData(config: Monocle24Config): Promise<{ data: StreamData | null; error?: string }> {
    try {
      // If a custom stream URL is provided, use it
      if (config.streamUrl) {
        return {
          data: {
            streamUrl: config.streamUrl,
            title: 'Monocle 24',
          },
        };
      }

      // Use Monocle 24 official stream URL
      // Stream URL from StreamTheWorld API
      const defaultStreamUrl = 'https://playerservices.streamtheworld.com/api/livestream-redirect/MONOCLE_24_SC';
      
      const result = {
        data: {
          streamUrl: defaultStreamUrl,
          title: 'Monocle 24',
        },
      };
      
      return result;
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch Monocle 24 stream data',
      };
    }
  }
}

export const monocle24Service = new Monocle24Service();

