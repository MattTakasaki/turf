import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const next = searchParams.next || "/";
  const showDevHint = process.env.NODE_ENV !== "production";

  return (
    <div className="flex flex-1 items-center justify-center py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="text-2xl">⛳</span>
          <span className="text-xl font-bold tracking-tight text-ink">TurfTaktic</span>
        </div>
        <div className="card p-6">
          <h1 className="mb-1 text-lg font-semibold text-ink">Sign in</h1>
          <p className="mb-5 text-sm text-muted">Welcome back. Sign in to your course.</p>
          <LoginForm next={next} />
        </div>
        {showDevHint && (
          <div className="mt-4 rounded-lg border border-line bg-panel/40 p-3 text-xs text-faint">
            <div className="mb-1 font-semibold text-muted">Dev accounts</div>
            Seeded staff use their email (e.g. <code className="text-muted">dale@golfwms.test</code>,{" "}
            <code className="text-muted">jake@golfwms.test</code>) with the password from{" "}
            <code className="text-muted">SUPABASE_SEED_PASSWORD</code>.
          </div>
        )}
      </div>
    </div>
  );
}
