import AppTabs from '@/components/app-tabs';
import { BackgroundSync } from '@/components/background-sync';

export default function AppLayout() {
  return (
    <>
      <BackgroundSync />
      <AppTabs />
    </>
  );
}
