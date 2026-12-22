'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../../lib/supabase/client';

const organizationTypes = [
  ['school', 'مدرسه'],
  ['university', 'دانشگاه'],
  ['educational_center', 'مرکز آموزشی'],
  ['physical_lab', 'آزمایشگاه فیزیکی'],
  ['company', 'شرکت'],
  ['industrial_facility', 'کارخانه و واحد صنعتی'],
  ['research_institute', 'مرکز پژوهشی'],
  ['other', 'سایر سازمان‌ها'],
];

export default function OrganizationsWorkspace() {
  const [organizations, setOrganizations] = useState([]);
  const [displayName, setDisplayName] = useState('');
  const [organizationType, setOrganizationType] = useState('physical_lab');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  async function loadOrganizations() {
    const supabase = createClient();
    const { data: memberships, error: membershipError } = await supabase
      .from('organization_members')
      .select('organization_id, member_role, membership_status')
      .eq('membership_status', 'active');
    if (membershipError) throw membershipError;

    const ids = (memberships || []).map((item) => item.organization_id);
    if (!ids.length) {
      setOrganizations([]);
      return;
    }

    const { data, error: organizationError } = await supabase
      .from('organizations')
      .select('id, display_name, organization_type, status, created_at')
      .in('id', ids)
      .order('created_at', { ascending: false });
    if (organizationError) throw organizationError;

    setOrganizations((data || []).map((organization) => ({
      ...organization,
      member_role: memberships.find((item) => item.organization_id === organization.id)?.member_role,
    })));
  }

  useEffect(() => {
    loadOrganizations().catch((err) => {
      setError(true);
      setMessage(err.message || 'بارگذاری سازمان‌ها انجام نشد.');
    });
  }, []);

  async function createOrganization(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      const supabase = createClient();
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error('برای ساخت سازمان ابتدا وارد حساب خود شوید.');

      const { error: insertError } = await supabase.from('organizations').insert({
        display_name: displayName.trim(),
        organization_type: organizationType,
        created_by: userData.user.id,
      });
      if (insertError) throw insertError;

      setDisplayName('');
      setMessage('سازمان ایجاد شد و حساب شما به‌عنوان مالک سازمان ثبت شد.');
      await loadOrganizations();
    } catch (err) {
      setError(true);
      setMessage(err.message || 'ایجاد سازمان انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">ORGANIZATION WORKSPACE</span>
        <h1>سازمان‌های من</h1>
        <p>مدیریت فضای مستقل مدارس، دانشگاه‌ها، آزمایشگاه‌ها و مجموعه‌های صنعتی.</p>
      </header>

      <section className="welcome-card">
        <h2>ایجاد حساب سازمانی</h2>
        <p>هر سازمان فضای کاری مستقل دارد. پس از ایجاد، شما مالک سازمان خواهید بود و می‌توانید در مراحل بعد اعضا و دسترسی‌های آن را مدیریت کنید.</p>
        {message && <div className={`notice ${error ? 'error' : ''}`} role="status">{message}</div>}
        <form onSubmit={createOrganization}>
          <div className="field">
            <label htmlFor="organization-name">نام سازمان</label>
            <input id="organization-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={160} required placeholder="مثلاً آزمایشگاه مرکزی ..." />
          </div>
          <div className="field">
            <label htmlFor="organization-type">نوع سازمان</label>
            <select id="organization-type" value={organizationType} onChange={(event) => setOrganizationType(event.target.value)}>
              {organizationTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <button className="submit" type="submit" disabled={busy}>{busy ? 'در حال ایجاد…' : 'ایجاد حساب سازمانی'}</button>
        </form>
      </section>

      <section className="welcome-card" style={{ marginTop: 24 }}>
        <h2>سازمان‌های عضو</h2>
        {organizations.length === 0
          ? <p>هنوز عضو هیچ سازمانی نیستید. می‌توانید اولین سازمان را ایجاد کنید.</p>
          : <div className="feature-list">
              {organizations.map((organization) => (
                <article className="feature" key={organization.id}>
                  <span className="feature-icon">⌂</span>
                  <span>
                    <strong>{organization.display_name}</strong><br />
                    <small>{organizationTypes.find(([value]) => value === organization.organization_type)?.[1] || 'سازمان'} · نقش شما: {organization.member_role}</small>
                  </span>
                </article>
              ))}
            </div>}
      </section>
    </main>
  );
}
