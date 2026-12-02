/**
 * Shared data contract for Salon-AX.
 * This file is jointly maintained; changes require agreement from both
 * 经营管理 / 系统集成 and AI consultation ownership.
 */

/** UUID v4 string. Number IDs are not valid in the shared data model. */
export type UUID = string;

export interface Customer {
  id: UUID;
  name_cn: string;
  name_kr: string;
  name_en: string;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: UUID;
  customerId: UUID;
  stylistId: UUID;
  scheduledAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'done' | 'cancelled';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Visit {
  id: UUID;
  customerId: UUID;
  appointmentId: UUID | null;
  visitedAt: string;
  serviceSummary: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: UUID;
  customerId: UUID;
  appointmentId: UUID | null;
  visitId: UUID | null;
  amount: number;
  currency: string;
  paidAt: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Maintained by 서주영.
 * This structure is for frontend integration and read-only/shared access only;
 * the AI consultation implementation and schema fields it owns are not
 * implemented here.
 */
export interface Consultation {
  id: UUID;
  customerId: UUID;
  photoRef: string | null;
  chosenStyle: string | null;
  suggestions: string[];
  status: string;
  created_at: string;
  updated_at: string;
}

export interface GeneratedAsset {
  id: UUID;
  customerId: UUID;
  consultationId: UUID;
  kind: string;
  storagePath: string;
  mimeType: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}
