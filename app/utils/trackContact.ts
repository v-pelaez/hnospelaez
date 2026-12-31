// Sends the contact events to Umami. The script only exists in the production build (see
// nuxt.config.ts), so everywhere else `window.umami` is missing and nothing happens.
// We call this from @click instead of using `data-umami-event`: with that attribute the Umami
// tracker cancels the click on same-tab links and navigates by itself.

declare global {
  interface Window {
    umami?: {
      track: (name: string, data?: Record<string, string>) => unknown;
    };
  }
}

export function trackContact(name: "contact-whatsapp" | "contact-phone"): void;
export function trackContact(name: "contact-email", data: { method: "link" | "copy" }): void;
export function trackContact(name: string, data?: Record<string, string>): void {
  // No window while the page is prerendered
  if (typeof window === "undefined") return;

  // Statistics must never break a contact link: not awaited, and every error is ignored
  try {
    Promise.resolve(window.umami?.track(name, data)).catch(() => {});
  } catch {
    // Same for an error thrown straight away
  }
}
