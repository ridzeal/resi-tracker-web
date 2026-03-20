import { z } from 'zod';

export const trackingSchema = z.object({
  partner: z.string().min(1, 'Partner is required'),
  resi: z.string().min(1, 'Resi number is required').regex(/^[\w-]+$/, 'Invalid resi format'),
  cached: z.boolean().optional().default(true),
});

export type TrackingRequest = z.infer<typeof trackingSchema>;

export const partnerSchema = z.object({
  id: z.string(),
  resi: z.string(),
});

export type PartnerRequest = z.infer<typeof partnerSchema>;
