import { useMutation, useQuery } from '@tanstack/react-query';

import { deleteAccount, getBotInfo, requestCode, verifyCode } from '@/api/auth';
import { useSession } from '@/lib/session';
import { queryKeys } from '@/queries/keys';

export function useRequestCode() {
  return useMutation({ mutationFn: requestCode });
}

export function useVerifyCode() {
  return useMutation({ mutationFn: verifyCode });
}

export function useDeleteAccount() {
  const { signOut } = useSession();

  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: signOut,
  });
}

export function useBotInfo() {
  return useQuery({
    queryKey: queryKeys.bot,
    queryFn: getBotInfo,
    staleTime: Infinity,
  });
}
