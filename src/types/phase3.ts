export interface CustomerProfile {
  id: string;
  phone: string;
  fullName: string | null;
  pointsBalance: number;
  totalVisits: number;
  totalSpent: number;
  lastVisitAt: string;
}
