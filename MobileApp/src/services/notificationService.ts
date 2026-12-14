import api from './api';

export type PendingNotification = {
  id: string | number;
  type: string;
  event?: string;
  title: string;
  message: string;
  created_at: string;
  reference?: string | number;
  action?: {
    endpoint: string;
    method: string;
    payload: Record<string, unknown>;
  };
  context?: Record<string, unknown>;
};

export type InvitedValidator = {
  phone_number: string;
  full_name: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  rejection_reason: string | null;
  responded_at: string | null;
};

export const getPendingNotifications = async () => {
  const response = await api.get('notifications/pending/');
  return response.data as {
    count: number;
    results: PendingNotification[];
  };
};

export const getNotificationInbox = async () => {
  const response = await api.get('notifications/inbox/');
  return response.data;
}

export type PendingRequestDetail = {
  id: string;
  request_type: string;
  operation_type: string;
  operation_type_display: string;
  group: { id: number | null; name: string };
  initiator: { phone_number: string; full_name: string | null };
  initiated_at: string;
  expires_at: string;
  status: string;
    details: {
    temp_group_id?: number;
    quorum?: number;
    validators_required?: number;
    validators_accepted?: number;
    validators?: InvitedValidator[];
  };
};

export const getPendingRequestDetail = async (
  requestId: string
): Promise<PendingRequestDetail> => {
  const response = await api.get(
    `notifications/pending/${encodeURIComponent(requestId)}/`
  );
  return response.data;

  
};

