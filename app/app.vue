<template>
  <!-- 
    Background is neutral-950 (almost black) and base text is neutral-200 (light gray, to avoid eye strain).
    Base font size is increased with text-lg and antialiased for sharper rendering.
  -->
  <div
    class="min-h-screen bg-neutral-950 font-sans text-neutral-200 text-lg antialiased flex flex-col relative"
  >
    <TheHeader />

    <main class="flex-grow">
      <NuxtPage />
    </main>

    <TheFooter />

    <CookieBanner />
  </div>
</template>

<script setup lang="ts">
import { useHead, useSeoMeta } from "#imports";

// Structured data for Google (LocalBusiness). Address and phone are identical
// to the legal notice and ContactSection; opening hours are taken from ContactSection.
// Pending from the owner (not present in the code, so not invented): sameAs (social profiles), geo, priceRange.
const SITE_URL = "https://hermanospelaez.com";
const businessSchema = {
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": `${SITE_URL}/#business`,
  name: "Hnos. Peláez Carpintería Artesanal",
  legalName: "Carpinteria Artesanal Hermanos Peláez S.L.",
  description:
    "Carpintería artesanal en Huelva. Muebles a medida, locales comerciales y ebanistería con maderas nobles.",
  image: `${SITE_URL}/images/seoimage.webp`,
  url: `${SITE_URL}/`,
  telephone: "+34635518659",
  email: "carpinteriahermanospelaez@gmail.com",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Calle Juan de la Plaza 1, 3º B",
    addressLocality: "Huelva",
    postalCode: "21007",
    addressRegion: "Andalucía",
    addressCountry: "ES",
  },
  areaServed: { "@type": "City", name: "Huelva" },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "18:00",
    },
  ],
};

// Global metadata; title/description/canonical/og:title/og:url are set by each page (usePageSeo)
useHead({
  htmlAttrs: { lang: "es" },
  meta: [
    { name: "geo.region", content: "ES-H" },
    { name: "geo.placename", content: "Huelva" },
  ],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify(businessSchema),
    },
  ],
});

useSeoMeta({
  ogSiteName: "Hnos. Peláez",
  ogLocale: "es_ES",
  ogType: "website",
  ogImage: `${SITE_URL}/images/seoimage.webp`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: "Hnos. Peláez, carpintería artesanal en Huelva",
  twitterCard: "summary_large_image",
  twitterImage: `${SITE_URL}/images/seoimage.webp`,
});
</script>

<style>
html {
  scroll-behavior: smooth;
}

/*
  PrimeUI kill-switch: the PrimeUI module injects a host (#p-license-host, maximum z-index)
  with a red "Invalid PrimeUI License" notice that covers the "Aceptar" button of the cookie banner.
  Verified with generate + local server + headless Edge: without this rule the notice appears.
  Keep it until @primevue/nuxt-module is removed (no component is used; see audit.md C6).
*/
div[style*="z-index: 99999"],
div[style*="z-index: 2147483647"] {
  display: none !important;
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
</style>
