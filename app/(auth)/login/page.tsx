import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — Veloce",
};

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Wordmark */}
        <div className="mb-8 flex items-center justify-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-black">
            <span className="text-sm font-bold text-white">V</span>
          </span>
          <span className="text-lg font-semibold tracking-tight text-gray-900">
            Veloce
          </span>
        </div>

        <h1 className="mb-6 text-center text-2xl font-bold tracking-tight text-gray-900">
          Sign in to your account
        </h1>

        <LoginForm />
      </div>
    </div>
  );
}
