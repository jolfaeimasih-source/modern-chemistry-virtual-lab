'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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

const memberRoles = [
  ['lab_manager', 'مدیر آزمایشگاه'],
  ['researcher', 'پژوهشگر'],
  ['teacher', 'مدرس'],
  ['student', 'دانشجو / دانش‌آموز'],
  ['staff', 'کارمند'],
  ['billing_manager', 'مسئول مالی'],
  ['viewer', 'فقط مشاهده'],
  ['org_admin', 'مدیر سازمان'],
];

export default function OrganizationsWorkspace() {
  const [organizations, setOrganizations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [invitations, setInvitations] = useState([]);
  const [displayName, setDisplayName] = useState('');
  const [organizationType, setOrganizationType] = useState('physical_lab');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('researcher');
  const [inviteLink, setInviteLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  const selectedOrganization = organizations.find((item) => item.id === selectedId);
  const canManageMembers = selectedOrganization?.status === 'active' && ['owner', 'org_admin'].includes(selectedOrganization?.member_role);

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
      setSelectedId('');
      return;
    }

    const { data, error: organizationError } = await supabase
      .from('organizations')
      .select('id, display_name, organization_type, status, created_at')
      .in('id', ids)
      .order('created_at', { ascending: false });
    if (organizationError) throw organizationError;

    const mapped = (data || []).map((organization) => ({
      ...organization,
      member_role: memberships.find((item) => item.organization_id === organization.id)?.member_role,
    }));
    setOrganizations(mapped);
    setSelectedId((current) => mapped.some((item) => item.id === current) ? current : mapped[0]?.id || '');
  }

  async function loadInvitations(organizationId) {
    if (!organizationId) {
      setInvitations([]);
      return;
    }
    const supabase = createClient();
    const { data, error: invitationError } = await supabase
      .from('organization_invitations')
      .select('id, invited_email, member_role, invitation_status, expires_at, created_at')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false });
    if (invitationError) throw invitationError;
    setInvitations(data || []);
  }

  useEffect(() => {
    loadOrganizations().catch((err) => {
      setError(true);
      setMessage(err.message || 'بارگذاری سازمان‌ها انجام نشد.');
    });
  }, []);

  useEffect(() => {
    if (selectedId && canManageMembers) {
      loadInvitations(selectedId).catch((err) => {
        setError(true);
        setMessage(err.message || 'بارگذاری دعوت‌نامه‌ها انجام نشد.');
      });
    } else {
      setInvitations([]);
    }
  }, [selectedId, canManageMembers]);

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

  async function createInvitation(event) {
    event.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    setMessage('');
    setInviteLink('');
    setError(false);
    try {
      const supabase = createClient();
      const { data, error: inviteError } = await supabase.rpc('create_organization_invitation', {
        target_organization_id: selectedId,
        target_email: inviteEmail.trim().toLowerCase(),
        target_role: inviteRole,
      });
      if (inviteError) throw inviteError;
      const invitation = data?.[0];
      if (!invitation?.invitation_token) throw new Error('لینک دعوت ساخته نشد.');
      const link = `${window.location.origin}/organizations/accept?token=${invitation.invitation_token}`;
      setInviteLink(link);
      setInviteEmail('');
      setMessage('دعوت‌نامه ساخته شد. لینک را برای فرد موردنظر ارسال کنید؛ اعتبار لینک ۷ روز است.');
      await loadInvitations(selectedId);
    } catch (err) {
      setError(true);
      setMessage(err.message || 'ساخت دعوت‌نامه انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvitation(invitationId) {
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      const supabase = createClient();
      const { error: revokeError } = await supabase.rpc('revoke_organization_invitation', {
        target_invitation_id: invitationId,
      });
      if (revokeError) throw revokeError;
      setMessage('دعوت‌نامه لغو شد.');
      await loadInvitations(selectedId);
    } catch (err) {
      setError(true);
      setMessage(err.message || 'لغو دعوت‌نامه انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  async function copyInviteLink() {
    await navigator.clipboard.writeText(inviteLink);
    setMessage('لینک دعوت کپی شد.');
  }

  return (
    <main className="workspace">
      <header className="workspace-header">
        <span className="eyebrow">ORGANIZATION WORKSPACE</span>
        <h1>سازمان‌های من</h1>
        <p>فضای مستقل مدارس، دانشگاه‌ها، آزمایشگاه‌ها، شرکت‌ها و مجموعه‌های صنعتی.</p>
        <Link className="tab active" href="/organizations/preview">مشاهده پیش‌نمایش فرم‌های همکاری و عضویت</Link>
      <p><a href="/workspaces">فهرست فضاهای کاری</a></p></header>

      <section className="welcome-card">
        <h2>ایجاد حساب سازمانی</h2>
        <p>هر سازمان فضای کاری مستقل دارد. شما پس از ایجاد، مالک آن خواهید بود.</p>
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
          : <>
              <div className="field">
                <label htmlFor="organization-select">انتخاب فضای سازمانی</label>
                <select id="organization-select" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                  {organizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.display_name} — {organizationTypes.find(([value]) => value === organization.organization_type)?.[1] || 'سازمان'}
                    </option>
                  ))}
                </select>
              </div>
              {selectedOrganization && <>
                <p>نقش شما: <strong>{selectedOrganization.member_role === 'owner' ? 'مالک سازمان' : selectedOrganization.member_role}</strong> · وضعیت سازمان: {selectedOrganization.status === 'pending' ? 'در انتظار تأیید' : selectedOrganization.status === 'active' ? 'فعال' : selectedOrganization.status === 'rejected' ? 'ردشده' : selectedOrganization.status === 'suspended' ? 'تعلیق‌شده' : 'در انتظار تأیید'}</p>
                <Link className="submit" href={`/organizations/${selectedOrganization.id}`}>ورود به فضای سازمانی</Link>
              </>}
            </>}
      </section>

      {selectedOrganization && canManageMembers && (
        <section className="welcome-card" style={{ marginTop: 24 }}>
          <h2>مدیریت اعضا و دعوت‌نامه‌ها</h2>
          <p>برای هر همکار یک دعوت‌نامه ایمیلی بسازید. فرد باید با همان ایمیل وارد سامانه شود تا عضویت فعال شود.</p>
          <form onSubmit={createInvitation}>
            <div className="field">
              <label htmlFor="invite-email">ایمیل همکار</label>
              <input id="invite-email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required placeholder="name@example.com" />
            </div>
            <div className="field">
              <label htmlFor="invite-role">نقش در سازمان</label>
              <select id="invite-role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}>
                {memberRoles.filter(([value]) => selectedOrganization.member_role === 'owner' || !['org_admin', 'billing_manager'].includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <button className="submit" type="submit" disabled={busy}>{busy ? 'در حال انجام…' : 'ساخت دعوت‌نامه'}</button>
          </form>
          {inviteLink && <div className="notice" style={{ marginTop: 16 }}>
            <p>این لینک را برای همکار ارسال کنید. هر شخصی که آن را دریافت می‌کند باید با ایمیل دعوت‌شده وارد شود.</p>
            <input readOnly value={inviteLink} aria-label="لینک دعوت" />
            <button className="submit" type="button" onClick={copyInviteLink}>کپی لینک دعوت</button>
          </div>}
          <h3 style={{ marginTop: 28 }}>دعوت‌نامه‌های اخیر</h3>
          {invitations.length === 0 ? <p>هنوز دعوت‌نامه‌ای ساخته نشده است.</p> : <div className="feature-list">
            {invitations.map((invitation) => (
              <article className="feature" key={invitation.id}>
                <span className="feature-icon">✉</span>
                <span style={{ flex: 1 }}>
                  <strong>{invitation.invited_email}</strong><br />
                  <small>{invitation.member_role} · {invitation.invitation_status} · انقضا: {new Date(invitation.expires_at).toLocaleDateString('fa-IR')}</small>
                </span>
                {invitation.invitation_status === 'pending' && <button type="button" className="tab" disabled={busy} onClick={() => revokeInvitation(invitation.id)}>لغو</button>}
              </article>
            ))}
          </div>}
        </section>
      )}
    </main>
  );
}
