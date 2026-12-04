// Single composable for cookie consent (Consent Mode v2).
// Without consent gtag.js is NOT loaded (nuxt-gtag in initMode "manual").
const COOKIE_CONSENT_KEY = "hnos_pelaez_cookie_consent";

type ConsentChoice = "accepted" | "rejected" | null;

export function useCookieConsent() {
  const { gtag, initialize } = useGtag();
  // State shared between the banner, the footer and /cookies
  const choice = useState<ConsentChoice>("cookie-consent-choice", () => null);
  const isBannerVisible = useState<boolean>("cookie-consent-visible", () => false);
  const loaded = useState<boolean>("cookie-consent-loaded", () => false);

  // Only analytics_storage is granted; ad_* stay denied (there is no advertising)
  const applyConsent = (value: ConsentChoice): void => {
    if (value === "accepted") {
      if (!loaded.value) {
        initialize();
        loaded.value = true;
      }
      gtag("consent", "update", { analytics_storage: "granted" });
    } else if (loaded.value) {
      gtag("consent", "update", { analytics_storage: "denied" });
    }
  };

  const save = (value: Exclude<ConsentChoice, null>): void => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, value);
    } catch {
      // storage unavailable: the choice only applies to this session
    }
    choice.value = value;
    isBannerVisible.value = false;
    applyConsent(value);
  };

  // Reads the saved choice (client only) and applies it
  const init = (): void => {
    let stored: string | null;
    try {
      stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch {
      stored = null;
    }
    if (stored === "accepted" || stored === "rejected") {
      choice.value = stored;
      applyConsent(stored);
    } else {
      isBannerVisible.value = true;
    }
  };

  // Reopens the banner to change or revoke the decision
  const openSettings = (): void => {
    isBannerVisible.value = true;
  };

  return {
    choice,
    isBannerVisible,
    init,
    accept: () => save("accepted"),
    reject: () => save("rejected"),
    openSettings,
  };
}
