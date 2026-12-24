export const WORKSPACE_CATALOG = [
  {
    id: 'platform',
    title: 'مدیریت سامانه',
    description: 'مدیریت کلان کاربران، سازمان‌ها و عملیات پلتفرم.',
    href: '/admin',
    roles: ['admin'],
    kind: 'platform',
  },
  {
    id: 'sales',
    title: 'فروش و ارتباط با مشتری',
    description: 'پیگیری مشتریان، درخواست‌ها و فرایندهای فروش.',
    href: '/sales',
    roles: ['sales_manager', 'sales'],
    kind: 'platform',
  },
  {
    id: 'organizations',
    title: 'سازمان‌های من',
    description: 'مدیریت عضویت‌ها، دعوت همکاران و فضاهای سازمانی.',
    href: '/organizations',
    roles: ['admin', 'sales_manager', 'sales', 'owner', 'org_admin', 'lab_manager', 'billing_manager', 'researcher', 'teacher', 'student', 'staff', 'viewer'],
    kind: 'organization',
  },
  {
    id: 'laboratory',
    title: 'آزمایشگاه مجازی',
    description: 'محیط علمی و آموزشی برای اجرای سناریوها و شبیه‌سازی‌ها.',
    href: '/laboratory',
    roles: ['owner', 'org_admin', 'lab_manager', 'researcher', 'teacher', 'student', 'staff', 'viewer'],
    kind: 'laboratory',
  },
  {
    id: 'chemical-bank',
    title: 'بانک علمی مواد شیمیایی',
    description: 'جست‌وجو و بررسی اطلاعات علمی، مشخصات و منابع مواد.',
    href: '/chemical-bank',
    roles: ['admin', 'sales_manager', 'sales', 'owner', 'org_admin', 'lab_manager', 'billing_manager', 'researcher', 'teacher', 'student', 'staff', 'viewer'],
    kind: 'science',
  },
];

export function getWorkspaceCatalogForRole(role) {
  if (!role) return [];
  return WORKSPACE_CATALOG.filter((workspace) => workspace.roles.includes(role));
}
