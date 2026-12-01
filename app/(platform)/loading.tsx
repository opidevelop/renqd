import Image from "next/image";

export default function PlatformLoading() {
  return (
    <main className="renqd-loading" aria-label="Caricamento Renqd" role="status">
      <div className="renqd-loading-brand">
        <Image src="/brand/renqd-logo.svg" alt="Renqd" width={190} height={72} priority />
      </div>
      <div className="renqd-loading-caption">Le tue idee, in ordine.</div>
      <div className="renqd-loading-progress"><span /></div>
      <div className="renqd-loading-skeleton" aria-hidden="true">
        <i /><i /><i />
      </div>
    </main>
  );
}
