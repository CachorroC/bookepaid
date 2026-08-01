/**
 * Stub — the real dashboard (aggregation routes + charts/screen) is S8's
 * scope. This exists only so post-onboarding and post-login redirects
 * (`/dashboard`) land somewhere real instead of 404ing.
 */
export default function DashboardPage() {
  return (
    <main className="bp-page">
      <h1 className="bp-h1">Dashboard</h1>
      <p className="bp-body">Coming soon.</p>
    </main>
  );
}
