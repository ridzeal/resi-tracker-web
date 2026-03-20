import { type Page } from 'playwright';
import { Scraper, ScraperError, NotFoundError } from '@/scraper/base/Scraper';
import { BrowserPool } from '@/scraper/base/BrowserPool';
import type { TrackingResult, TrackingEvent, TrackingStatus } from '@/types/tracking';

export class TikiScraper extends Scraper {
  partnerId = 'tiki';
  trackingUrl = 'https://tiki.id/id/track';

  constructor(private browserPool: BrowserPool) {
    super();
  }

  async track(resi: string): Promise<TrackingResult> {
    const normalizedResi = this.normalizeResi(resi);
    const page = await this.browserPool.getPage();

    try {
      // Navigate to tracking page
      await page.goto(this.trackingUrl, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });

      // Wait for page to fully load (including reCAPTCHA)
      await page.waitForTimeout(3000);

      // Find and fill the resi input
      const inputSelector = 'input[placeholder*="resi"], input[type="text"]';
      await page.waitForSelector(inputSelector, { timeout: 10000 });
      await page.fill(inputSelector, normalizedResi);

      // Click the track button
      const buttonSelector = 'button[type="submit"], button:has-text("Lacak"), button:has-text("Track")';
      await page.click(buttonSelector);

      // Wait for results or error
      await page.waitForTimeout(5000);

      // Check for error (tracking not found)
      const notFoundText = await page.$eval('body', (el) => el.innerText);
      if (
        notFoundText.toLowerCase().includes('not found') ||
        notFoundText.toLowerCase().includes('tidak ditemukan') ||
        notFoundText.toLowerCase().includes('invalid')
      ) {
        throw new NotFoundError('Tracking number not found');
      }

      // Wait for tracking result to appear
      await page.waitForSelector('#tmp-show-data, .tracking-result, [class*="tracking"]', {
        timeout: 15000,
      }).catch(() => {
        throw new ScraperError('NO_RESULT', 'No tracking result found');
      });

      // Parse the tracking data from HTML
      return await this.parseTrackingData(page, normalizedResi);
    } catch (error) {
      if (error instanceof ScraperError) {
        throw error;
      }
      console.error('TIKI scraping error:', error);
      throw new ScraperError(
        'SCRAPER_ERROR',
        `Failed to track package: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      await this.browserPool.returnPage(page);
    }
  }

  private async parseTrackingData(page: Page, resi: string): Promise<TrackingResult> {
    // Extract all tracking information using JavaScript
    const trackingData = await page.evaluate(() => {
      const result: any = {};

      // Get main status text
      const statusElement = document.querySelector('#tmp-show-data p.mb-0');
      if (statusElement) {
        result.statusText = statusElement.textContent?.trim() || '';
      }

      // Get sender and receiver info
      const tableRows = document.querySelectorAll('table.table tbody tr');
      tableRows.forEach((row) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 2) {
          const text = cells[0].textContent?.trim() || '';
          const value = cells[1].textContent?.trim() || '';

          if (text.includes('Pengirim')) {
            result.sender = value;
          } else if (text.includes('Penerima')) {
            result.receiver = value;
          } else if (text.includes('Dikirim')) {
            result.shippedDate = value;
          } else if (text.includes('Estimasi')) {
            result.estimatedDate = value;
          }
        }
      });

      // Get tracking history
      const historyRows = document.querySelectorAll(
        'table.table-tracking-history tbody tr'
      );
      result.history = Array.from(historyRows).map((row) => {
        const cells = row.querySelectorAll('td');
        const locationCell = cells[1];
        if (!locationCell) return null;

        const text = locationCell.textContent?.trim() || '';
        const parts = text.split('\n');
        const location = parts[0]?.trim() || '';
        const description = parts.slice(1).join('\n').trim() || '';

        // Extract date and time
        const dateSpan = locationCell.querySelector('span.text-md-end');
        const dateText = dateSpan?.textContent?.trim() || '';
        const dateParts = dateText.split(' ');
        const date = dateParts[0] || '';
        const time = dateParts[1] || '';

        return {
          location,
          description,
          date,
          time,
        };
      }).filter(Boolean);

      return result;
    });

    // Build tracking events
    const history: TrackingEvent[] = trackingData.history
      .filter((item: any) => item !== null)
      .map((item: any) => {
        const timestamp = `${item.date} ${item.time}`;
        return {
          timestamp: this.formatTimestamp(timestamp),
          status: this.extractStatus(item.description),
          location: item.location || 'Unknown',
          description: item.description || 'No description available',
        };
      });

    // Get current status
    const currentStatus = history.length > 0 ? history[0] : null;
    const status = this.determineStatus(currentStatus?.status || 'UNKNOWN', history);

    // Extract recipient name
    let recipient: string | null = null;
    if (trackingData.receiver) {
      const lines = trackingData.receiver.split('\n');
      recipient = lines[0]?.trim() || null;
    }

    return {
      partner: this.partnerId,
      resi,
      status,
      currentLocation: currentStatus?.location || null,
      deliveredAt: status === 'DELIVERED' ? currentStatus?.timestamp || null : null,
      recipient,
      history,
      fetchedAt: new Date().toISOString(),
    };
  }

  private formatTimestamp(dateString: string): string {
    if (!dateString) return new Date().toISOString();

    // Parse format: "20 Mar 2026 08:56"
    const months: Record<string, string> = {
      Jan: '01',
      Feb: '02',
      Mar: '03',
      Apr: '04',
      May: '05',
      Jun: '06',
      Jul: '07',
      Aug: '08',
      Sep: '09',
      Oct: '10',
      Nov: '11',
      Dec: '12',
    };

    const match = dateString.match(/(\d{1,2})\s+(\w{3})\s+(\d{4})\s+(\d{2}):(\d{2})/);
    if (match) {
      const [, day, month, year, hour, minute] = match;
      const monthNum = months[month] || '01';
      return `${year}-${monthNum}-${day.padStart(2, '0')}T${hour}:${minute}:00`;
    }

    return new Date().toISOString();
  }

  private extractStatus(text: string): TrackingStatus {
    const lowerText = text.toLowerCase();

    if (
      lowerText.includes('deliver') ||
      lowerText.includes('diterima') ||
      lowerText.includes('success') ||
      lowerText.includes('terkirim') ||
      lowerText.includes('received by')
    ) {
      return 'DELIVERED';
    }
    if (
      lowerText.includes('out for delivery') ||
      lowerText.includes('with delivery') ||
      lowerText.includes('antar')
    ) {
      return 'OUT_FOR_DELIVERY';
    }
    if (
      lowerText.includes('departed') ||
      lowerText.includes('in transit') ||
      lowerText.includes('process') ||
      lowerText.includes('dalam pengiriman')
    ) {
      return 'IN_TRANSIT';
    }
    if (
      lowerText.includes('arrived') ||
      lowerText.includes('manifest') ||
      lowerText.includes('pusat sortir')
    ) {
      return 'MANIFESTED';
    }
    if (
      lowerText.includes('pick') ||
      lowerText.includes('pickup') ||
      lowerText.includes('collect') ||
      lowerText.includes('dibuat') ||
      lowerText.includes('received')
    ) {
      return 'PICKED_UP';
    }
    if (
      lowerText.includes('exception') ||
      lowerText.includes('problem') ||
      lowerText.includes('issue') ||
      lowerText.includes('delay')
    ) {
      return 'EXCEPTION';
    }

    return 'UNKNOWN';
  }

  private determineStatus(currentStatus: TrackingStatus, history: TrackingEvent[]): TrackingStatus {
    if (history.length > 0) {
      return history[0].status;
    }
    return currentStatus;
  }
}
