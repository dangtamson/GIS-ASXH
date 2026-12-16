import { FolderHeart, HandHeart, Home, MapPinned, Newspaper } from "lucide-react";
import { useLocation, useNavigate } from "zmp-ui";

const NAV_ITEMS = [
  { path: "/", label: "Trang chủ", icon: Home, isCenter: false },
  { path: "/programs", label: "Vận động", icon: FolderHeart, isCenter: false },
  { path: "/map", label: "Bản đồ", icon: MapPinned, isCenter: true },
  { path: "/news", label: "Tin tức", icon: Newspaper, isCenter: false },
  { path: "/pledge", label: "Ủng hộ", icon: HandHeart, isCenter: false }
] as const;

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <nav
      aria-label="Điều hướng chính Zalo Mini App"
      className="zma-bottom-nav fixed inset-x-0 bottom-0 z-[900] border-t border-orange-200/80 bg-white/95 shadow-[0_-4px_20px_rgba(124,29,18,0.08)] backdrop-blur-xl"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-end px-1 pb-1.5">
        {NAV_ITEMS.map(({ path, label, icon: Icon, isCenter }) => {
          const active = isActive(path);
          if (isCenter) {
            return (
              <button
                key={path}
                type="button"
                onClick={() => navigate(path, { replace: location.pathname === path })}
                className="group flex flex-col items-center justify-end gap-0.5 border-0 bg-transparent p-0"
              >
                <span
                  className={`-mt-6 grid h-[52px] w-[52px] place-items-center rounded-full border-4 border-white shadow-lg transition-transform active:scale-95 ${
                    active
                      ? "bg-gradient-to-br from-[#9a2810] to-[#d94e18] text-white ring-2 ring-amber-300/80"
                      : "bg-gradient-to-br from-[#b93815] to-[#dc5820] text-white"
                  }`}
                >
                  <Icon size={22} strokeWidth={2.2} />
                </span>
                <span className={`text-[10.5px] font-bold leading-tight ${active ? "text-[#b93815]" : "text-slate-700"}`}>
                  {label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path, { replace: location.pathname === path })}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border-0 bg-transparent py-1 transition-colors ${
                active ? "text-[#b93815]" : "text-slate-500"
              }`}
            >
              <span className={`grid h-7 w-10 place-items-center rounded-full ${active ? "bg-orange-50 text-[#b93815]" : ""}`}>
                <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
              </span>
              <span className={`text-[10.5px] leading-tight ${active ? "font-bold" : "font-medium"}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
