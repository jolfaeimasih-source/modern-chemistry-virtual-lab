import { notFound } from 'next/navigation';
import LocalRolePreview from './local-role-preview';
export const metadata={title:'پیش‌نمایش نقش‌ها | شیمی مدرن',robots:{index:false,follow:false}};
export default function LocalRolePreviewPage(){if(process.env.NODE_ENV==='production')notFound();return <LocalRolePreview/>;}
