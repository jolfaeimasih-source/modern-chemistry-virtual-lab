import { Suspense } from 'react';
import LoginForm from './login-form';

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-shell"><p>در حال بارگذاری…</p></main>}>
      <LoginForm />
    </Suspense>
  );
}
