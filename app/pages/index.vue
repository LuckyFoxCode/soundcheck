<template>
  <main class="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
    <header
      class="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-strong bg-panel px-4 py-3"
    >
      <div class="flex items-center gap-3">
        <span
          class="inline-block size-2.5 rounded-pill bg-led-ok"
          aria-hidden="true"
        />
        <span class="font-mono text-xs font-semibold tracking-wider uppercase">
          SOUNDCHECK // STUDIO BOOKING
        </span>
      </div>
      <span class="font-mono text-xs text-ink-secondary uppercase tabular-nums">
        UNIT 01 // FOUNDATION
      </span>
    </header>

    <section class="grid gap-px overflow-hidden rounded-panel border border-grid bg-panel">
      <div class="p-6">
        <p class="mb-2 font-mono text-xs tracking-wider text-ink-secondary uppercase">
          System Status
        </p>
        <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">
          Tactile Hardware Booking Platform
        </h1>
        <p class="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          Base scaffold initialized with Nuxt 4, Tailwind CSS v4, Swiss Grid design tokens, Drizzle
          ORM (libSQL / Turso), ESLint with Vue accessibility rules, Prettier, and Vitest.
        </p>
      </div>

      <dl class="grid grid-cols-1 gap-px border-t border-grid bg-recessed sm:grid-cols-3">
        <div class="bg-panel p-4">
          <dt class="font-mono text-[11px] text-ink-muted uppercase">Database</dt>
          <dd class="mt-1 font-mono text-sm font-medium">Drizzle + libSQL</dd>
        </div>
        <div class="bg-panel p-4">
          <dt class="font-mono text-[11px] text-ink-muted uppercase">Grid Unit</dt>
          <dd class="mt-1 font-mono text-sm font-medium tabular-nums">4px / 8px</dd>
        </div>
        <div class="bg-panel p-4">
          <dt class="font-mono text-[11px] text-ink-muted uppercase">Accent Signal</dt>
          <dd class="mt-1 flex items-center gap-2 font-mono text-sm font-medium tabular-nums">
            <span
              class="inline-block size-3 rounded-panel bg-signal"
              aria-hidden="true"
            />
            #FF4F00
          </dd>
        </div>
      </dl>
    </section>
  </main>
</template>
