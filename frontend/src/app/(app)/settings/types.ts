export interface BusinessSettings {
  name          : string;
  type          : string;
  currency      : string;
  gstRegistered : boolean;
  gstRatePercent: number;
}

export interface TeamUser {
  id   : string;
  name : string;
  email: string;
  role : 'OWNER' | 'MANAGER';
}

export const CURRENCY_OPTIONS = [
  {
    value: 'AUD',
    label: 'AUD ($)' 
  },
  {
    value: 'NZD',
    label: 'NZD ($)' 
  },
  {
    value: 'USD',
    label: 'USD ($)' 
  },
  {
    value: 'GBP',
    label: 'GBP (£)' 
  },
  {
    value: 'EUR',
    label: 'EUR (€)' 
  },
];
