/**
 * Frozen cross-module contract for Salon-AX.
 * The Legacy* interfaces below adapt the current CRM schema until its migration
 * to the frozen model is complete.
 */

export type UUID = string;

export interface Customer {
  id: UUID;
  name: string;
  phone: string | null;
  gender: string | null;
  note: string | null;
  created_at: string;
}

export interface Staff {
  id: UUID;
  name: string;
  role: string;
}

export interface Service {
  id: UUID;
  name: string;
  price: number;
  duration_min: number;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Appointment {
  id: UUID;
  customer_id: UUID;
  staff_id: UUID;
  service_id: UUID;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
}

export interface Consent {
  id: UUID;
  customer_id: UUID;
  photo_consent: boolean;
  consented_at: string;
}

export interface HairstyleRecommendation {
  style: string;
  reason: string;
}

export type ConsultationStatus =
  | 'pending'
  | 'recommending'
  | 'recommended'
  | 'transforming'
  | 'completed'
  | 'failed';

export interface Consultation {
  id: UUID;
  customer_id: UUID;
  appointment_id: UUID | null;
  preferences_json: Record<string, unknown>;
  recommendations_json: HairstyleRecommendation[];
  selected_style: string | null;
  status: ConsultationStatus;
  error_message: string | null;
  request_id: string | null;
  created_at: string;
}

export type PhotoType = 'original' | 'result';

export interface Photo {
  id: UUID;
  customer_id: UUID;
  consultation_id: UUID;
  type: PhotoType;
  storage_path: string;
  created_at: string;
}

export interface ServiceRecord {
  id: UUID;
  customer_id: UUID;
  appointment_id: UUID;
  service_id: UUID;
  note: string | null;
  amount: number;
  created_at: string;
}

export interface Payment {
  id: UUID;
  customer_id: UUID;
  service_record_id: UUID;
  amount: number;
  method: string;
  status: string;
  created_at: string;
}

export interface MarketingDraft {
  id: UUID;
  customer_id: UUID;
  channel: string;
  content: string;
  created_at: string;
}

export type LegacyAppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'done'
  | 'cancelled';

export interface LegacyCustomer {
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

export interface LegacyAppointment {
  id: UUID;
  customerId: UUID;
  stylistId: UUID;
  scheduledAt: string;
  endsAt: string;
  status: LegacyAppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LegacyVisit {
  id: UUID;
  customerId: UUID;
  appointmentId: UUID | null;
  visitedAt: string;
  serviceSummary: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LegacyTransaction {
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

export interface LegacyConsultation {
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
