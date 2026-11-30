import api from './api';

// Demander la distribution du solde d'un groupe
export const requestGroupDistribution = async (groupId: number) => {
  const response = await api.post(
    `groups/${groupId}/distribution/request/`
  );

  return response.data;
};

// Répondre à une demande de distribution
export const respondToGroupDistribution = async (
  reference: string,
  accept: boolean,
  rejectionReason?: string
) => {
  const response = await api.post(
    `operations/${reference}/distribution/respond/`,
    {
      accept,
      ...(rejectionReason
        ? { rejection_reason: rejectionReason }
        : {}),
    }
  );

  return response.data;
};