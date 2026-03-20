import { chromium, type Browser, type Page } from 'playwright';
import { ScraperError } from './Scraper';
import type { TrackingResult, TrackingEvent, TrackingStatus } from '@/types/tracking';

export class BrowserPool {
  private browser: Browser | null = null;
  private activePages: Set<Page> = new Set();
  private maxPages = 5;
  private initializing = false;

  async getPage(): Promise<Page> {
    if (!this.browser) {
      if (this.initializing) {
        await this.waitForInitialization();
      } else {
        this.initializing = true;
        this.browser = await chromium.launch({
          headless: true,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--disable-gpu',
          ],
        });
        this.initializing = false;
      }
    }

    if (!this.browser) {
      throw new Error('Failed to initialize browser');
    }

    if (this.activePages.size >= this.maxPages) {
      // Wait for a page to be returned
      await new Promise<void>((resolve) => {
        const checkInterval = setInterval(() => {
          if (this.activePages.size < this.maxPages) {
            clearInterval(checkInterval);
            resolve();
          }
        }, 100);
      });
    }

    const page = await this.browser.newPage({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });
    this.activePages.add(page);
    return page;
  }

  async returnPage(page: Page): Promise<void> {
    this.activePages.delete(page);
    try {
      await page.close();
    } catch (error) {
      console.error('Error closing page:', error);
    }
  }

  private async waitForInitialization(): Promise<void> {
    while (this.initializing) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async shutdown(): Promise<void> {
    // Close all active pages
    this.activePages.forEach((page) => {
      page.close().catch((error) => {
        console.error('Error closing page during shutdown:', error);
      });
    });
    this.activePages.clear();

    // Close browser
    if (this.browser) {
      this.browser.close().catch((error) => {
        console.error('Error closing browser:', error);
      });
      this.browser = null;
    }
  }
}
