export default function PlatformLoading() {
  return (
    <main className="renqd-loading" aria-label="Caricamento Renqd" role="status">
      <div className="renqd-loading-brand">renqd<span>.</span></div>
      <div className="renqd-loading-caption">Le tue idee, in ordine.</div>
      <div className="renqd-loading-progress"><span /></div>
      <div className="renqd-loading-skeleton" aria-hidden="true">
        <i /><i /><i />
      </div>
    </main>
  );
}
