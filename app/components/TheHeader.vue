<template>
  <!-- Main header -->
  <header
    class="fixed w-full top-0 z-40 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-900 transition-all duration-300"
  >
    <div class="container mx-auto px-4 h-24 flex items-center justify-between">
      <!-- Link to the home page and logo -->
      <NuxtLink
        to="/"
        class="relative z-50 flex items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F3A328] focus-visible:outline-offset-4"
      >
        <img
          src="/images/logohorizontal.svg"
          alt="Hnos. Peláez Logo"
          width="656"
          height="156"
          class="h-12 w-auto"
        />
      </NuxtLink>

      <!-- Desktop navigation -->
      <nav class="hidden md:flex gap-10 text-lg font-medium text-neutral-400 items-center h-full">
        <NuxtLink to="/#about" class="hover:text-white transition-colors">El Taller</NuxtLink>
        <NuxtLink to="/#clients" class="hover:text-white transition-colors">Clientes</NuxtLink>
        <NuxtLink to="/#contact" class="hover:text-white transition-colors">Contacto</NuxtLink>
      </nav>

      <!-- Hamburger button for mobile (only shown while the menu is closed) -->
      <button
        class="md:hidden text-neutral-300 hover:text-white p-2 relative z-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F3A328] transition-colors"
        ref="openButton"
        aria-label="Abrir Menu"
        aria-haspopup="dialog"
        :aria-expanded="isMobileMenuOpen"
        @click="openMobileMenu"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-8 w-8"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>
    </div>
  </header>

  <!-- Teleport renders the layer in the <body> to avoid CSS stacking/clipping issues -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isMobileMenuOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
        class="fixed inset-0 bg-neutral-950/95 backdrop-blur-xl z-50 md:hidden flex flex-col pt-32 px-8"
        @keydown.esc="closeMobileMenu"
      >
        <!-- Close button for the mobile navigation -->
        <button
          ref="closeButton"
          class="absolute top-8 right-6 text-neutral-300 hover:text-white p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F3A328] transition-colors"
          aria-label="Cerrar Menu"
          @click="closeMobileMenu"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-8 w-8"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        <nav class="flex flex-col gap-8 text-2xl font-medium text-neutral-300 mt-4">
          <NuxtLink
            to="/#about"
            class="hover:text-white transition-colors border-b border-neutral-800 pb-4"
            @click="closeMobileMenu"
            >El Taller</NuxtLink
          >
          <NuxtLink
            to="/#clients"
            class="hover:text-white transition-colors border-b border-neutral-800 pb-4"
            @click="closeMobileMenu"
            >Clientes</NuxtLink
          >
          <NuxtLink
            to="/#contact"
            class="hover:text-white transition-colors pb-4"
            @click="closeMobileMenu"
            >Contacto</NuxtLink
          >
        </nav>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";

// Visibility state of the menu
const isMobileMenuOpen = ref<boolean>(false);
const openButton = ref<HTMLButtonElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);

// Opens the mobile menu and locks the document's vertical scrolling
const openMobileMenu = (): void => {
  isMobileMenuOpen.value = true;
  document.body.style.overflow = "hidden";
  // Moves focus to the close button so the keyboard operates inside the menu
  void nextTick(() => closeButton.value?.focus());
};

// Closes the mobile menu and restores normal scrolling
const closeMobileMenu = (): void => {
  isMobileMenuOpen.value = false;
  document.body.style.overflow = "";
  // Returns focus to the button that opened the menu
  void nextTick(() => openButton.value?.focus());
};
</script>
