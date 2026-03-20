'use client';

import type { TrackingResult, TrackingEvent } from '@/types/tracking';

interface TrackingResultProps {
  result: TrackingResult;
}

export function TrackingResultDisplay({ result }: TrackingResultProps) {
  const statusColors = {
    PENDING: 'bg-gray-100 text-gray-800',
    PICKED_UP: 'bg-blue-100 text-blue-800',
    MANIFESTED: 'bg-blue-100 text-blue-800',
    IN_TRANSIT: 'bg-yellow-100 text-yellow-800',
    OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-800',
    DELIVERED: 'bg-green-100 text-green-800',
    EXCEPTION: 'bg-red-100 text-red-800',
    UNKNOWN: 'bg-gray-100 text-gray-800',
  };

  const statusLabels = {
    PENDING: 'Pending',
    PICKED_UP: 'Picked Up',
    MANIFESTED: 'Manifested',
    IN_TRANSIT: 'In Transit',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Delivered',
    EXCEPTION: 'Exception',
    UNKNOWN: 'Unknown',
  };

  return (
    <div className="space-y-6">
      {/* Current Status Card */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Tracking Information</h2>
          <span
            className={`px-4 py-2 rounded-full text-sm font-semibold ${
              statusColors[result.status]
            }`}
          >
            {statusLabels[result.status]}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-500">Tracking Number</p>
            <p className="text-lg font-semibold text-gray-900">{result.resi}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Partner</p>
            <p className="text-lg font-semibold text-gray-900 uppercase">{result.partner}</p>
          </div>
          {result.currentLocation && (
            <div>
              <p className="text-sm text-gray-500">Current Location</p>
              <p className="text-lg font-semibold text-gray-900">{result.currentLocation}</p>
            </div>
          )}
          {result.deliveredAt && (
            <div>
              <p className="text-sm text-gray-500">Delivered At</p>
              <p className="text-lg font-semibold text-gray-900">
                {new Date(result.deliveredAt).toLocaleString()}
              </p>
            </div>
          )}
          {result.recipient && (
            <div>
              <p className="text-sm text-gray-500">Received By</p>
              <p className="text-lg font-semibold text-gray-900">{result.recipient}</p>
            </div>
          )}
        </div>
      </div>

      {/* Tracking History Timeline */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <h3 className="text-xl font-bold text-gray-900 mb-6">Tracking History</h3>
        
        {result.history.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No tracking history available</p>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200"></div>
            
            <div className="space-y-6">
              {result.history.map((event, index) => (
                <TrackingEventItem
                  key={index}
                  event={event}
                  isLatest={index === 0}
                  statusColors={statusColors}
                  statusLabels={statusLabels}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Last Updated */}
      <div className="text-center text-sm text-gray-500">
        Last updated: {new Date(result.fetchedAt).toLocaleString()}
      </div>
    </div>
  );
}

interface TrackingEventItemProps {
  event: TrackingEvent;
  isLatest: boolean;
  statusColors: Record<string, string>;
  statusLabels: Record<string, string>;
}

function TrackingEventItem({ event, isLatest, statusColors, statusLabels }: TrackingEventItemProps) {
  return (
    <div className="relative flex items-start gap-4">
      {/* Timeline dot */}
      <div
        className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
          isLatest ? 'bg-primary-600' : 'bg-gray-300'
        }`}
      >
        {isLatest && (
          <svg
            className="w-4 h-4 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        )}
      </div>

      {/* Event content */}
      <div className="flex-1 bg-gray-50 rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              statusColors[event.status]
            }`}
          >
            {statusLabels[event.status]}
          </span>
          <span className="text-sm text-gray-500">
            {new Date(event.timestamp).toLocaleString()}
          </span>
        </div>
        <p className="text-gray-900 font-medium mb-1">{event.description}</p>
        {event.location && (
          <p className="text-sm text-gray-600">📍 {event.location}</p>
        )}
      </div>

      {isLatest && (
        <div className="absolute -top-2 -right-2">
          <span className="flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-primary-500"></span>
          </span>
        </div>
      )}
    </div>
  );
}
