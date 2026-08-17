import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="w-full max-w-sm rounded-lg border border-zinc-800 bg-zinc-900/50 p-8 shadow-xl">
      <h1 className="mb-1 text-2xl font-bold text-zinc-50">LBN League Manager</h1>
      <p className="mb-6 text-sm text-zinc-400">Sign in to manage your Blood Bowl league.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
