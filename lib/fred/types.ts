export interface FredObservation {
  date: string; // "YYYY-MM-DD"
  value: string; // FRED returns numeric values as strings; "." marks missing
}

export interface FredObservationsResponse {
  observations: FredObservation[];
}

export interface RatePoint {
  date: string; // "YYYY-MM-DD"
  value: number;
}
