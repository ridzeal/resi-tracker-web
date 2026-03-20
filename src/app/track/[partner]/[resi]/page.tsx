'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import type { TrackingResult } from '@/types/tracking';
import { TrackingResultDisplay } from '@/components/tracking/TrackingResult';

export default function TrackResultPage() {
  const params = useParams();
  const router = useRouter();
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const partner = params.partner as string;
  const resi = params.resi as string;

  useEffect(() => {
    async function fetchTracking() {
      try {
        setLoading(true);
        setError(null);

        const response = await axios.post('/api/v1/track', {
          partner,
          resi,
        });

        if (response.data.success) {
          setResult(response.data.data);
        } else {
          setError(response.data.error?.message || 'Failed to track package');
        }
      } catch (err: any) {
        console.error('Tracking error:', err);
        setError(
          err.response?.data?.error?.message ||
            err.message ||
            'An error occurred while tracking your package'
        );
      } finally {
        setLoading(false);
      }
    }

    fetchTracking();
  }, [partner, resi]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-primary-100">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group">
              <svg
                className="w-6 h-6 text-gray-600 group-hover:text-primary-600 transition-colors"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
              <span className="text-lg font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                Back to Home
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <svg
                className="w-8 h-8 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
              <h1 className="text-2xl font-bold text-gray-900">Resi Tracker</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Loading State */}
          {loading && (
            <div className="bg-white rounded-xl shadow-lg p-12 text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Tracking your package...</p>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-white rounded-xl shadow-lg p-8 border border-red-200">
              <div className="text-center">
                <svg
                  className="w-16 h-16 text-red-500 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <h2 className="text-xl font-bold text-gray-900 mb-2">Tracking Error</h2>
                <p className="text-gray-600 mb-6">{error}</p>
                <Link
                  href="/"
                  className="inline-block bg-primary-600 hover:bg-primary-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors"
                >
                  Try Again
                </Link>
              </div>
            </div>
          )}

          {/* Result */}
          {result && !loading && !error && (
            <TrackingResultDisplay result={result} />
          )}
        </div>
      </section>
    </main>
  );
}
