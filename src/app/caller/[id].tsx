// Anyone's caller page: /caller/<wallet address>.
import { useLocalSearchParams } from 'expo-router';

import { ProfileView } from '@/components/profile';
import { Header, Screen } from '@/components/ui';
import { useMe } from '@/lib/me';

export default function CallerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { address } = useMe();
  return (
    <Screen header={<Header title="Caller" />}>
      <ProfileView address={id} self={id === address} />
    </Screen>
  );
}
