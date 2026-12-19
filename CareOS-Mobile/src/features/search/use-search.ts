import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { searchCircle } from '@/api/search.api';

/** Same limits as the server. */
export const MIN_SEARCH = 2;
export const MAX_SEARCH = 80;

/** What is really searched: no extra spaces, or null while it is too short. */
export function searchText(typed: string) {
  const q = typed.trim().replace(/\s+/g, ' ').slice(0, MAX_SEARCH).trim();
  return q.length >= MIN_SEARCH ? q : null;
}

export function useSearch(circleId: string, q: string | null) {
  return useQuery({
    queryKey: ['search', circleId, q],
    queryFn: () => searchCircle(circleId, q!),
    enabled: !!circleId && !!q,
    placeholderData: q ? keepPreviousData : undefined,
    // Always fresh, and never kept on the phone.
    staleTime: 0,
    gcTime: 0,
  });
}
