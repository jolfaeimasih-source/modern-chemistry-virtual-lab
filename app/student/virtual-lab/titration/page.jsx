import { requireRole } from '../../../../lib/auth/guards';
import { createClient } from '../../../../lib/supabase/server';
import TitrationLab from './titration-lab';

export default async function TitrationPage() {
  const claims = await requireRole(['student']);
  const supabase = await createClient();
  const { data } = await supabase.from('virtual_experiment_runs')
    .select('id, status, parameters, observations, created_at, completed_at')
    .eq('user_id', claims.sub).eq('experiment_slug', 'strong-acid-base-titration')
    .order('created_at', { ascending: false }).limit(10);
  return (
    <main className="workspace virtual-lab-shell">
      <a className="lab-back-link" href="/student/virtual-lab">← فهرست آزمایش‌ها</a>
      <header className="workspace-header"><span className="eyebrow">شیمی تجزیه · آزمایش تعاملی</span><h1>تیتراسیون اسید قوی و باز قوی</h1><p>افزودن کنترل‌شده تیترکننده، محاسبه pH و ثبت داده‌های واقعی مدل شیمیایی</p></header>
      <TitrationLab recentRuns={data ?? []} />
    </main>
  );
}
