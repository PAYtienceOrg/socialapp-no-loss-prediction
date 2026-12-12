// Anyone's caller page: /caller/<wallet address>.
import { useLocalSearchParams } from 'expo-router';

import { ProfileView } from '@/components/profile';
import { Header, Screen } from '@/components/ui';
import { isMine, useMe } from '@/lib/me';

export default function CallerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  return (
    <Screen header={<Header title="Caller" />}>
      <ProfileView address={id} self={isMine(id, me)} />
    </Screen>
  );
}
