export type Role = 'PERSONERO' | 'CONTRALOR';
export type UserRole = 'ADMIN' | 'MESA';

export interface Candidate {
  id: string;
  name: string;
  number: number;
  photo: string;
  role: Role;
}

export interface User {
  id: string;
  username: string;
  name: string;
  role: UserRole;
}

export interface Config {
  title: string;
  is_enabled: boolean;
}

export interface Vote {
  id?: string;
  candidate_id: string | null;
  role: Role;
  station_id: string;
  station_name: string;
  timestamp: any;
}

export interface VoteResult {
  candidate_id: string | null;
  name: string | null;
  number: number | null;
  role: Role;
  station_id: string;
  station_name: string;
  count: number;
}
