import api from './api';

export type SecurityAlert = {
  id: number;
  group_id: number;
  group_name: string;
  operation_reference: string | null;
  user_phone_number?: string | null;
  alert_type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  title: string;
  description: string;
  details: Record<string, unknown> | null;
  status: 'OPEN' | 'REVIEWED' | 'RESOLVED';
  created_at: string;
  reviewed_at?: string | null;
};

export type SecurityAlertResponse = {
  count: number;
  results: SecurityAlert[];
};

export const getSecurityAlerts = async (): Promise<SecurityAlertResponse> => {
  const response = await api.get('security-alerts/');
  return response.data;
};

export const getSecurityAlertDetail = async (
  id: number
): Promise<SecurityAlert | null> => {
  const { results } = await getSecurityAlerts();
  return results.find((alert) => alert.id === id) ?? null;
};

export const markSecurityAlertAsRead = async (id: number) => {
  const response = await api.post(`security-alerts/${id}/read/`);
  return response.data;
};