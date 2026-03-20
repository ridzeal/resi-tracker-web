import type { TrackingResult } from '@/types/tracking';

export class ScraperError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'ScraperError';
  }
}

export class RateLimitError extends ScraperError {
  constructor(message = 'Rate limit exceeded') {
    super('RATE_LIMITED', message, 429);
  }
}

export class NotFoundError extends ScraperError {
  constructor(message = 'Tracking not found') {
    super('TRACKING_NOT_FOUND', message, 404);
  }
}

export abstract class Scraper {
  abstract partnerId: string;
  abstract trackingUrl: string;

  abstract track(resi: string): Promise<TrackingResult>;

  protected normalizeResi(resi: string): string {
    return resi.replace(/\s+/g, '').toUpperCase();
  }

  private parseTimestamp(dateString: string): string {
    // Try to parse various date formats
    const formats = [
      'DD MMM YYYY, HH:mm',
      'YYYY-MM-DD HH:mm:ss',
      'DD/MM/YYYY HH:mm',
      'MMM DD, YYYY hh:mm A',
    ];

    // For now, return as-is if can't parse
    return dateString || new Date().toISOString();
  }
}
