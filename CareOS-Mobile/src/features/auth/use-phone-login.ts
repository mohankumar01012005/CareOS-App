import { useQuery } from '@tanstack/react-query';

import { getAuthOptions } from '@/api/phone.api';

function useAuthOptions() {
  return useQuery({ queryKey: ['auth-options'], queryFn: getAuthOptions, staleTime: 10 * 60 * 1000 }).data;
}

/** True when the server can send login codes by SMS. Until we know, phone login stays hidden. */
export const usePhoneLoginAvailable = () => useAuthOptions()?.phoneLogin ?? false;

/** True when the server can text people about a missed medicine. */
export const useSmsRemindersAvailable = () => useAuthOptions()?.smsReminders ?? false;

/** True when the server can send the weekly email. */
export const useWeeklyEmailAvailable = () => useAuthOptions()?.weeklyEmail ?? false;
