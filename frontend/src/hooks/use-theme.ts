import { useEffect, useSyncExternalStore } from "react";

const eventName = "logpose-theme-change";
const readTheme = () => localStorage.getItem("theme") === "dark";

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener("storage", listener);
  };
}

function setDark(isDark: boolean) {
  localStorage.setItem("theme", isDark ? "dark" : "light");
  window.dispatchEvent(new Event(eventName));
}

export function useTheme() {
  const isDark = useSyncExternalStore(subscribe, readTheme);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);
  return { isDark, setDark };
}
