import { ArrowLeft } from "lucide-react";
import { useNavigate } from "zmp-ui";

interface TopBarProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  variant?: "brand" | "light";
}

export default function TopBar({
  title,
  subtitle,
  showBack = false,
  onBack,
  variant = "brand"
}: TopBarProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  const isBrand = variant === "brand";

  return (
    <header
      className={`zma-safe-top sticky top-0 z-[800] shrink-0 border-b px-3.5 pb-2.5 pr-[108px] ${
        isBrand
          ? "border-[#9a2810]/30 bg-gradient-to-r from-[#8f2110] via-[#b93815] to-[#c94a18] text-white shadow-sm"
          : "border-orange-200/70 bg-white/95 text-slate-900 backdrop-blur-xl"
      }`}
    >
      <div className="flex min-h-[36px] items-center gap-2.5">
        {showBack ? (
          <button
            type="button"
            aria-label="Quay lại"
            onClick={handleBack}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border-0 transition active:scale-95 ${
              isBrand ? "bg-white/15 text-white hover:bg-white/25" : "bg-orange-50 text-[#9a2810]"
            }`}
          >
            <ArrowLeft size={18} />
          </button>
        ) : (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-50 p-0.5 ring-1 ring-amber-300/80">
            <img
              src="./images/logo/mttq-logo.webp"
              alt="MTTQ TP. Cần Thơ"
              className="h-8 w-8 object-contain"
            />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1
            className={`m-0 truncate text-[13.5px] font-extrabold leading-tight tracking-tight ${
              isBrand ? "text-white" : "text-[#7c1d12]"
            }`}
          >
            {title}
          </h1>
          {subtitle ? (
            <p
              className={`m-0 mt-0.5 truncate text-[11px] font-medium leading-tight ${
                isBrand ? "text-amber-100/95" : "text-[#c2410c]"
              }`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
    </header>
  );
}
