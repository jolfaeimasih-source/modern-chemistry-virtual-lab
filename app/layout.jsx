import './globals.css';

export const metadata = {
  title: 'آزمایشگاه مجازی شیمی مدرن',
  description: 'محیط آموزشی و تعاملی آزمایشگاه مجازی شیمی مدرن سپادان',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
