<template>
  <!--
    Nuxt renders this file instead of app.vue when an error happens, so the page shell
    (background, header, footer, cookie banner) is repeated here with the same classes.
    The same file becomes the static 404.html that the web server returns for unknown URLs.
  -->
  <div
    class="min-h-screen bg-neutral-950 font-sans text-neutral-200 text-lg antialiased flex flex-col relative"
  >
    <TheHeader />

    <main class="flex-grow">
      <div class="container mx-auto px-4 pt-40 pb-32 max-w-3xl min-h-[70vh] text-center">
        <p class="text-[#F3A328] text-xl font-bold tracking-widest mb-4">{{ statusCode }}</p>
        <h1 class="text-4xl md:text-6xl font-bold text-white mb-8 tracking-tight">
          {{ title }}
        </h1>
        <p class="text-xl text-neutral-300 mb-12 leading-relaxed">{{ description }}</p>

        <!--
          Plain anchors with root-absolute paths (not NuxtLink): this page is served at any depth
          (/a/b/c) and the router state of a failed route is not worth keeping, so a full page
          load is the most predictable way out of the error.
        -->
        <div class="flex flex-col sm:flex-row justify-center gap-6">
          <a
            href="/"
            class="bg-[#F3A328] text-neutral-950 font-bold px-10 py-4 rounded-full text-xl hover:bg-[#FFBD17] transition-colors shadow-lg"
          >
            Volver al inicio
          </a>
          <a
            href="/#contact"
            class="border border-neutral-700 text-white font-bold px-10 py-4 rounded-full text-xl hover:border-neutral-500 hover:bg-neutral-900 transition-colors"
          >
            Contactar con el taller
          </a>
        </div>
      </div>
    </main>

    <TheFooter />

    <CookieBanner />
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from "#app";
import { computed } from "vue";

const props = defineProps<{ error: NuxtError }>();

const statusCode = computed(() => props.error.statusCode || 500);
const isNotFound = computed(() => statusCode.value === 404);

const title = computed(() =>
  isNotFound.value ? "No encontramos esta página" : "Algo no ha salido bien",
);
const description = computed(() =>
  isNotFound.value
    ? "Puede que el enlace esté roto o que la página ya no exista. Puede volver al inicio o escribirnos si busca algo en concreto."
    : "Ha ocurrido un error inesperado. Inténtelo de nuevo en unos minutos o contacte con nosotros.",
);

// app.vue is not rendered on this page, so the language is declared here.
// noindex keeps the error page out of search results; it is also left out of the sitemap (nuxt.config.ts).
useHead({ htmlAttrs: { lang: "es" } });
useSeoMeta({
  title: () => `${title.value} | Hnos. Peláez`,
  robots: "noindex",
});
</script>
