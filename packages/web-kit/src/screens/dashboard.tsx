import { pageClass } from '../shell/layout.ts';
import { Dashboard } from '../dashboard/Dashboard.tsx';

/** 대시보드 (ui-ux.md 대시보드, FR-DASH-01). */
export function DashboardScreen() {
  return (
    <div className={pageClass}>
      <Dashboard />
    </div>
  );
}
