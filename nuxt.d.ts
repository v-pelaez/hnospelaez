declare module '@nuxt/schema' {
  interface NuxtConfig {
    gtag?: {
      id: string;
      initialConsent?: boolean;
      config?: Record<string, string | number | boolean>;
    }
  }
}

// Export an empty object so TypeScript treats this file as an external module
export {}