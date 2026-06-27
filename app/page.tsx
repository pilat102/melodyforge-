import { GeneratorTabs } from "@/components/generator-tabs";

export default function HomePage() {
  return (
    <div className="min-h-[calc(100vh-9rem)]">
      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div className="pattern-grid absolute inset-0 opacity-[0.15]" />
        <div className="relative mx-auto max-w-4xl px-4 py-12 text-center sm:py-16">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl mb-3">
            Создавай музыку с помощью ИИ
          </h1>
          <p className="mx-auto max-w-2xl text-base text-muted-foreground">
            Генерируй MIDI-инструменты, создавай вокальные партии по тексту,
            редактируй дорожки в piano roll
          </p>
        </div>
      </section>

      {/* Generator */}
      <section className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <GeneratorTabs />
      </section>
    </div>
  );
}
