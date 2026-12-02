import {
  getCompletedConsultationCount,
  getCustomerCount,
  getSimulatedRevenue,
  getTodayAppointmentCount,
} from '@/lib/dashboard/metrics';
import { DashboardClient } from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [
    customerCount,
    todayAppointments,
    completedConsultations,
    simulatedRevenue,
  ] = await Promise.all([
    getCustomerCount(),
    getTodayAppointmentCount(),
    getCompletedConsultationCount(),
    getSimulatedRevenue(),
  ]);

  return (
    <DashboardClient
      customerCount={customerCount}
      todayAppointments={todayAppointments}
      completedConsultations={completedConsultations}
      simulatedRevenue={simulatedRevenue}
    />
  );
}
