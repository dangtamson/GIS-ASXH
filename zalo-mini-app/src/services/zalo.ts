import {
  configAppView,
  followOA,
  getLocation,
  getUserInfo,
  openShareSheet,
  openWebview,
  showToast
} from "zmp-sdk/apis";

const isZaloRuntime = (): boolean => {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as unknown as { ZJSBridge?: unknown; ZaloJavaScriptInterface?: unknown }).ZJSBridge ||
      (window as unknown as { ZaloJavaScriptInterface?: unknown }).ZaloJavaScriptInterface ||
      /Zalo/i.test(navigator.userAgent || "")
  );
};

export async function initZaloAppView(): Promise<void> {
  if (!isZaloRuntime()) return;
  try {
    await configAppView({
      headerColor: "#b93815",
      headerTextColor: "white",
      statusBarType: "transparent",
      actionBar: {
        hide: true
      },
      hideAndroidBottomNavigationBar: false,
      hideIOSSafeAreaBottom: false
    });
  } catch {
    // Non-blocking outside Zalo container
  }
}

export async function showAppToast(message: string): Promise<void> {
  if (isZaloRuntime()) {
    try {
      await showToast({ message });
      return;
    } catch {
      // Fallback below
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("app:toast", { detail: { message } }));
  }
}

export async function copyToClipboard(text: string, successMsg = "Đã sao chép"): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    await showAppToast(successMsg);
    return true;
  } catch {
    await showAppToast("Không thể sao chép tự động, vui lòng giữ để sao chép.");
    return false;
  }
}

export async function requestCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  // 1. Try Zalo SDK location API when running inside Zalo
  if (isZaloRuntime()) {
    try {
      const res = await getLocation({});
      const lat = Number(res?.latitude);
      const lng = Number(res?.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
        return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) };
      }
    } catch {
      // Fall through to browser geolocation
    }
  }

  // 2. Fallback to standard Geolocation API
  if (typeof navigator !== "undefined" && "geolocation" in navigator) {
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6))
          });
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  return null;
}

export async function tryGetZaloUserName(): Promise<string | null> {
  if (!isZaloRuntime()) return null;
  try {
    const { userInfo } = await getUserInfo({ autoRequestPermission: false });
    return userInfo?.name?.trim() || null;
  } catch {
    return null;
  }
}

export async function shareContentOnZalo(params: {
  title: string;
  description: string;
  link?: string;
  thumbnail?: string;
}): Promise<void> {
  const shareUrl = params.link || (typeof window !== "undefined" ? window.location.href : "");
  if (isZaloRuntime()) {
    try {
      if (params.thumbnail) {
        await openShareSheet({
          type: "zmp_deep_link",
          data: {
            title: params.title,
            description: params.description,
            thumbnail: params.thumbnail
          }
        });
      } else {
        await openShareSheet({
          type: "text",
          data: {
            text: `${params.title}\n${params.description}`.trim()
          }
        });
      }
      return;
    } catch {
      // Fallback below
    }
  }

  if (typeof navigator !== "undefined" && "share" in navigator) {
    try {
      await navigator.share({
        title: params.title,
        text: params.description,
        url: shareUrl
      });
      return;
    } catch {
      // Ignore cancel
    }
  }

  await copyToClipboard(`${params.title} — ${shareUrl}`, "Đã sao chép liên kết chia sẻ");
}

export async function openUrlInApp(url: string): Promise<void> {
  if (!url) return;
  if (isZaloRuntime()) {
    try {
      await openWebview({ url });
      return;
    } catch {
      // Fallback to browser window
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function followCanThoOA(): Promise<void> {
  const oaId = (import.meta.env.VITE_ZALO_OA_ID || "").trim();
  if (!oaId) {
    await showAppToast("Chưa cấu hình Zalo OA ID trong .env");
    return;
  }
  if (isZaloRuntime()) {
    try {
      await followOA({ id: oaId, showDialogConfirm: true });
      await showAppToast("Cảm ơn bạn đã quan tâm OA Ủy ban MTTQ TP. Cần Thơ");
      return;
    } catch {
      // Fallback
    }
  }
  await showAppToast("Tính năng quan tâm Zalo OA hoạt động trên ứng dụng Zalo");
}
