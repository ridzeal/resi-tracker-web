export type TrackingStatus =
  | 'PENDING'
  | 'PICKED_UP'
  | 'MANIFESTED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'EXCEPTION'
  | 'UNKNOWN';

export interface TrackingEvent {
  timestamp: string;
  status: TrackingStatus;
  location: string;
  description: string;
}

export interface TrackingResult {
  partner: string;
  resi: string;
  status: TrackingStatus;
  currentLocation: string | null;
  deliveredAt: string | null;
  recipient: string | null;
  history: TrackingEvent[];
  fetchedAt: string;
}

export interface LogisticPartner {
  id: string;
  name: string;
  logo?: string;
  trackingUrl: string;
  active: boolean;
  resiPattern?: RegExp;
}
