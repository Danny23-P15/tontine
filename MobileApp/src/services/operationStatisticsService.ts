import api from './api';

export type OperationStatisticsData = {
  group_id: number;
  group_name: string;
  total_operations: number;
  successful_operations: number;
  rejected_operations: number;
  pending_operations: number;
  success_rate: number;
  by_type: { operation_type: string; count: number }[];
};

export const getGroupOperationStatistics = async (
  groupId: number
): Promise<OperationStatisticsData> => {
  const response = await api.get<OperationStatisticsData>(
    `groups/${groupId}/operations-statistics/`
  );
  return response.data;
};