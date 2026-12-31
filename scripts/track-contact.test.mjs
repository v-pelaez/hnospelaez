import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { parse } from "vue/compiler-sfc";
// Node strips the types itself, so the test imports the real helper
import { trackContact } from "../app/utils/trackContact.ts";

describe("trackContact", () => {
  afterEach(() => {
    delete globalThis.window;
  });

  it("does nothing while prerendering (no window)", () => {
    assert.doesNotThrow(() => trackContact("contact-phone"));
  });

  it("does nothing when Umami is missing", () => {
    globalThis.window = {};
    assert.doesNotThrow(() => trackContact("contact-phone"));
  });

  it("passes the event name and data to Umami", () => {
    const calls = [];
    globalThis.window = { umami: { track: (...args) => calls.push(args) } };

    trackContact("contact-whatsapp");
    trackContact("contact-email", { method: "copy" });

    assert.deepEqual(calls, [
      ["contact-whatsapp", undefined],
      ["contact-email", { method: "copy" }],
    ]);
  });

  it("swallows an error thrown by Umami", () => {
    globalThis.window = {
      umami: {
        track: () => {
          throw new Error("blocked");
        },
      },
    };
    assert.doesNotThrow(() => trackContact("contact-phone"));
  });

  it("swallows a rejected promise from Umami", async () => {
    globalThis.window = { umami: { track: () => Promise.reject(new Error("offline")) } };

    trackContact("contact-phone");

    // An unhandled rejection would be reported in this turn and fail the test
    await new Promise((resolve) => setImmediate(resolve));
  });
});

// Reads the component's template to check that each contact control is counted
describe("ContactSection wiring", () => {
  const source = readFileSync(
    new URL("../app/components/ContactSection.vue", import.meta.url),
    "utf8",
  );
  const { descriptor } = parse(source);

  function findElements(node, tag) {
    const own = node.tag === tag ? [node] : [];
    return own.concat((node.children ?? []).flatMap((child) => findElements(child, tag)));
  }

  // Static attributes as "name", bound ones as ":name", listeners as "@name" plus modifiers
  function attributes(element) {
    return Object.fromEntries(
      element.props.map((prop) => {
        if (prop.type === 6) return [prop.name, prop.value?.content ?? ""];
        const prefix = prop.name === "on" ? "@" : prop.name === "bind" ? ":" : `v-${prop.name}:`;
        const modifiers = prop.modifiers.map((modifier) => `.${modifier.content ?? modifier}`);
        return [`${prefix}${prop.arg?.content ?? ""}${modifiers.join("")}`, prop.exp?.content];
      }),
    );
  }

  it("counts the phone, email and WhatsApp links without taking over the click", () => {
    const links = findElements(descriptor.template.ast, "a").map(attributes);

    assert.deepEqual(
      links.map((link) => [link[":href"], link["@click"]]),
      [
        ["`tel:+${rawPhone}`", "trackContact('contact-phone')"],
        ["`mailto:${emailAddress}`", "trackContact('contact-email', { method: 'link' })"],
        ["whatsappLink", "trackContact('contact-whatsapp')"],
      ],
    );
    assert.doesNotMatch(source, /preventDefault\(|@click\.prevent|data-umami-event=/);
  });

  it("counts the email copy only after the clipboard accepted it, without waiting", () => {
    const [button] = findElements(descriptor.template.ast, "button").map(attributes);
    assert.equal(button["@click"], "copyEmailToClipboard");

    assert.match(
      descriptor.scriptSetup.content,
      /await navigator\.clipboard\.writeText\(emailAddress\);\s+trackContact\("contact-email", \{ method: "copy" \}\);/,
    );
    assert.doesNotMatch(source, /await trackContact/);
  });
});
