import { useEffect, useState } from "react";

export default function ToastHost() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ message?: string }>;
      const text = custom.detail?.message;
      if (!text) return;
      setMessage(text);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(null), 2600);
    };
    window.addEventListener("app:toast", handler);
    return () => {
      window.removeEventListener("app:toast", handler);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (!message) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-[1200] flex justify-center">
      <div className="max-w-sm rounded-xl bg-slate-900/92 px-4 py-2.5 text-center text-xs font-semibold text-white shadow-lg backdrop-blur-md">
        {message}
      </div>
    </div>
  );
}
