import AppTabs from '@/components/app-tabs';
import { BackgroundSync } from '@/components/background-sync';
import { StudySync } from '@/components/study-sync';
import { STUDY_MODE } from '@/lib/study';

export default function AppLayout() {
  return (
    <>
      <BackgroundSync />
      {STUDY_MODE ? <StudySync /> : null}
      <AppTabs />
    </>
  );
}
