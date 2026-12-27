export type EntryTier = 'free' | 'freemium' | 'paid';

export type Region =
  | 'Europe'
  | 'Americas'
  | 'Middle East'
  | 'Asia'
  | 'Oceania'
  | 'Global';

export type Genre =
  | 'Wildlife'
  | 'Documentary'
  | 'Portrait'
  | 'Street'
  | 'Fine Art'
  | 'Architecture'
  | 'Specialized';

export interface SubmissionSpecs {
  format: string;
  dimensions: string;
  limit: string;
  rules: string;
}

export interface Competition {
  id: string;
  title: string;
  organizer: string;
  location: string;
  region: Region;
  tier: EntryTier;
  cost: string;
  costNotes: string;
  closingDate: string; // YYYY-MM-DD
  closingTime: string;
  dateStatus: string;
  url: string;
  prizes: string;
  eligibility: string;
  genres: Genre[];
  categories: string[];
  specs: SubmissionSpecs;
  strictNoAI: boolean;
  custom?: boolean;
}

export interface ChecklistState {
  [competitionId: string]: {
    selectedPhotos?: boolean;
    exportedToSpec?: boolean;
    metadataCaptions?: boolean;
    rawBackedUp?: boolean;
    submitted?: boolean;
  };
}
