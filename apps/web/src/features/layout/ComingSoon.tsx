export function ComingSoon({ title }: { title: string }) {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
      <h1 className="font-display text-3xl font-extrabold italic">{title}</h1>
      <p className="mt-3 text-sm text-brand-silver">Yakında</p>
    </section>
  );
}
