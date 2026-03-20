# Resi Tracker - Package Tracking Web Application

A modern web application for tracking packages from multiple logistic partners in Indonesia, starting with TIKI.

## Features

- 🚀 Real-time package tracking
- 📦 Support for multiple logistic partners (starting with TIKI)
- 🎨 Beautiful, responsive UI built with Tailwind CSS
- ⚡ Fast and reliable with Next.js App Router
- 🔒 Secure input validation with Zod

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Web Scraping**: Playwright
- **Form Handling**: React Hook Form + Zod
- **HTTP Client**: Axios

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Install Playwright browsers:
```bash
npx playwright install chromium
```

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
web/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/v1/track/       # Tracking API endpoint
│   │   ├── track/[partner]/[resi]/  # Tracking results page
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Landing page
│   │   └── globals.css         # Global styles
│   ├── components/
│   │   └── tracking/           # Tracking components
│   │       ├── TrackingForm.tsx
│   │       └── TrackingResult.tsx
│   ├── scraper/                # Web scraping logic
│   │   ├── base/               # Base scraper classes
│   │   ├── partners/           # Partner-specific scrapers
│   │   └── index.ts
│   ├── lib/                    # Utilities
│   │   ├── validators.ts       # Zod schemas
│   │   └── constants.ts        # App constants
│   └── types/                  # TypeScript types
│       └── tracking.ts
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── next.config.mjs
```

## Usage

1. Select a logistic partner from the dropdown (currently TIKI)
2. Enter your tracking number (resi)
3. Click "Track Package"
4. View real-time tracking information and history

### Testing with Real Data

You can test with this TIKI tracking number: `660104047680`

## How It Works

### TIKI Scraper

The TIKI scraper works by:

1. **Loading the tracking page** - Navigates to `https://tiki.id/id/track`
2. **Handling reCAPTCHA** - Waits for Google reCAPTCHA v3 to initialize
3. **Submitting the form** - Fills in the resi number and clicks track
4. **Parsing results** - Extracts tracking data from the HTML response

The scraper handles TIKI's anti-bot measures by:
- Using a real browser (Playwright with Chromium)
- Waiting for page elements to load
- Using proper user agent strings
- Respecting the website's structure

## API Endpoints

### POST /api/v1/track

Track a package.

**Request:**
```json
{
  "partner": "tiki",
  "resi": "1234567890"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "partner": "tiki",
    "resi": "1234567890",
    "status": "DELIVERED",
    "currentLocation": "Jakarta",
    "deliveredAt": "2024-01-15T10:30:00Z",
    "recipient": "John Doe",
    "history": [...]
  }
}
```

### GET /api/v1/partners

Get list of supported logistic partners.

## Adding New Logistic Partners

To add a new logistic partner:

1. Create a new scraper in `src/scraper/partners/`
2. Add the partner to `src/lib/constants.ts`
3. Update the API route to handle the new partner

## Limitations

- Web scraping relies on the structure of partner websites, which may change
- Rate limiting may apply to prevent abuse
- Some partners may implement anti-bot measures

## Future Enhancements

- [ ] Add caching layer (Redis)
- [ ] Implement job queue for async scraping
- [ ] Add more logistic partners (JNE, POS Indonesia, etc.)
- [ ] Email/SMS notifications
- [ ] Tracking history persistence
- [ ] Admin dashboard
- [ ] API rate limiting

## License

MIT
