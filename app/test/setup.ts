import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// The first test in each file pays the cold route import; 1s is too tight
// when the whole suite runs in parallel.
configure({ asyncUtilTimeout: 5000 });

// jsdom lacks these browser APIs; Ant Design layout components need them.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }),
});

globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
