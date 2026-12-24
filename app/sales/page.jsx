import { requireRole } from '../../lib/auth/guards';

export default async function SalesWorkspacePage() {
  const claims = await requireRole(['sales_manager', 'sales']);
  return (
    <main className="workspace">
      <header className="workspace-header"><span className="eyebrow">MODERN SHIMI · SALES</span><h1>کارتابل مدیر فروش</h1><p>خوش آمدید، {claims.email}</p><p><a href="/workspaces">فهرست فضاهای کاری</a></p></header>
      <section className="welcome-card"><span className="role-pill">SALES</span><h2>فضای کاری فروش</h2><p>این کارتابل مطابق تفکیک نقش‌ها خارج از محیط سه‌بعدی آزمایشگاه نگه داشته شده است. امکانات اختصاصی فروش در ماژول فروش و عملیات سازمانی توسعه داده می‌شوند.</p></section>
    </main>
  );
}
