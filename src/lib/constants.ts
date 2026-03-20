import type { LogisticPartner } from '@/types/tracking';

export const LOGISTIC_PARTNERS: LogisticPartner[] = [
  {
    id: 'tiki',
    name: 'TIKI',
    trackingUrl: 'https://tiki.id/id/track',
    active: true,
    resiPattern: /^\d{10,12}$/,
  },
  // Add more partners as needed
  // {
  //   id: 'jne',
  //   name: 'JNE',
  //   trackingUrl: 'https://www.jne.co.id/id/tracking',
  //   active: false,
  // },
  // {
  //   id: 'pos',
  //   name: 'POS Indonesia',
  //   trackingUrl: 'https://www.posindonesia.co.id/id/tracking',
  //   active: false,
  // },
];

export function getPartnerById(id: string): LogisticPartner | undefined {
  return LOGISTIC_PARTNERS.find((p) => p.id === id);
}

export function getActivePartners(): LogisticPartner[] {
  return LOGISTIC_PARTNERS.filter((p) => p.active);
}
