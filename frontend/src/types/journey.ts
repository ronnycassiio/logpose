export interface Journey {
  visitor: string;
  source: string | null;
  campaign: string | null;
  adset: string | null;
  ad: string | null;
  reached_checkout: boolean;
  last_at: string;
  steps: { step: "page_view" | "checkout"; page: string; at: string }[];
}

export interface JourneySummary {
  days: number;
  visitors: number;
  checkouts: number;
  last_event_at: string | null;
  journeys: Journey[];
}
