import { FolderHeart, HandHeart, Home, MapPinned, Newspaper } from "lucide-react";
import { useLocation, useNavigate } from "zmp-ui";

export const MAIN_TAB_PATHS = ["/", "/programs", "/map", "/news", "/pledge"] as const;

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

  const handleTabPress = (path: string) => {
    if (location.pathname === path) return;
    navigate(path, { replace: true, animate: false });
  };

  return (
    <nav
      aria-label="Điều hướng chính Zalo Mini App"
      className="zma-bottom-nav relative z-[900] w-full shrink-0 border-t border-orange-200/80 bg-white shadow-[0_-4px_18px_rgba(124,29,18,0.08)]"
    >
      <div className="mx-auto grid h-[58px] max-w-lg grid-cols-5 items-end px-1 pb-1">
        {NAV_ITEMS.map(({ path, label, icon: Icon, isCenter }) => {
          const active = isActive(path);
          if (isCenter) {
            return (
              <button
                key={path}
                type="button"
                onClick={() => handleTabPress(path)}
                className="group flex flex-col items-center justify-end gap-0.5 border-0 bg-transparent p-0"
              >
                <span
                  className={`-mt-5 grid h-[48px] w-[48px] place-items-center rounded-full border-[3.5px] border-white shadow-md transition-transform active:scale-95 ${
                    active
                      ? "bg-gradient-to-br from-[#9a2810] to-[#d94e18] text-white ring-2 ring-amber-300/80"
                      : "bg-gradient-to-br from-[#b93815] to-[#dc5820] text-white"
                  }`}
                >
                  <Icon size={21} strokeWidth={2.2} />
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
              onClick={() => handleTabPress(path)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border-0 bg-transparent py-1 transition-colors ${
                active ? "text-[#b93815]" : "text-slate-500"
              }`}
            >
              <span className={`grid h-6 w-10 place-items-center rounded-full ${active ? "bg-orange-50 text-[#b93815]" : ""}`}>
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
