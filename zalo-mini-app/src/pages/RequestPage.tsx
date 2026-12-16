import BottomNav from "@/components/BottomNav";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import {
  copyToClipboard,
  requestCurrentCoordinates,
  showAppToast,
  tryGetZaloUserName
} from "@/services/zalo";
import type {
  LocationOption,
  NeedCategory,
  PublicRequestCreatePayload,
  RequestEvidencePhotoPayload
} from "@/types/social-assistance";
import { DEFAULT_CANTHO_PROVINCE_CODE, NEED_CATEGORY_OPTIONS } from "@/utils/format";
import {
  Camera,
  CheckCircle2,
  Copy,
  Crosshair,
  HeartHandshake,
  MapPin,
  Trash2
} from "lucide-react";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { Page, Spinner, useNavigate } from "zmp-ui";

interface EvidencePhotoItem extends RequestEvidencePhotoPayload {
  previewDataUrl: string;
}

const MAX_PHOTOS = 3;

async function compressImageToBase64(file: File): Promise<EvidencePhotoItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không hợp lệ."));
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Không hỗ trợ xử lý ảnh trên thiết bị."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const base64 = dataUrl.split(",")[1] || "";
        const estimatedBytes = Math.round((base64.length * 3) / 4);
        const safeName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        resolve({
          fileName: safeName,
          fileContentBase64: base64,
          mimeType: "image/jpeg",
          fileSize: estimatedBytes,
          previewDataUrl: dataUrl
        });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export default function RequestPage() {
  const navigate = useNavigate();

  const [wards, setWards] = useState<LocationOption[]>([]);
  const [loadingWards, setLoadingWards] = useState(true);

  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [needCategory, setNeedCategory] = useState<NeedCategory>("HOUSING");
  const [wardCode, setWardCode] = useState("");
  const [address, setAddress] = useState("");
  const [needDescription, setNeedDescription] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState<EvidencePhotoItem[]>([]);
  const [consent, setConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receiptCode, setReceiptCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [wardList, zaloName] = await Promise.all([
          publicApi.getWards(DEFAULT_CANTHO_PROVINCE_CODE),
          tryGetZaloUserName()
        ]);
        if (!active) return;
        const sorted = [...wardList].sort((a, b) => a.name.localeCompare(b.name, "vi"));
        setWards(sorted);
        if (zaloName) {
          setContactName((prev) => prev || zaloName);
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoadingWards(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleGetGps = async () => {
    setLocating(true);
    try {
      const coords = await requestCurrentCoordinates();
      if (coords) {
        setLatitude(String(coords.latitude));
        setLongitude(String(coords.longitude));
        void showAppToast("Đã lấy tọa độ GPS thành công");
      } else {
        void showAppToast("Chưa lấy được vị trí GPS, vui lòng cấp quyền định vị hoặc nhập tay.");
      }
    } finally {
      setLocating(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      void showAppToast(`Chỉ được đính kèm tối đa ${MAX_PHOTOS} hình ảnh minh chứng.`);
      return;
    }

    const picked = files.slice(0, remaining);
    try {
      const compressed = await Promise.all(picked.map((f) => compressImageToBase64(f)));
      setPhotos((prev) => [...prev, ...compressed].slice(0, MAX_PHOTOS));
    } catch (err) {
      void showAppToast(err instanceof Error ? err.message : "Không thể tải ảnh lên.");
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!contactName.trim()) {
      setErrorMsg("Vui lòng nhập họ tên người cần hỗ trợ hoặc người gửi đề nghị.");
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      setErrorMsg("Vui lòng nhập số điện thoại liên hệ hợp lệ.");
      return;
    }
    if (!wardCode) {
      setErrorMsg("Vui lòng chọn Xã/Phường thuộc TP. Cần Thơ để hệ thống phân công xác minh.");
      return;
    }
    if (!address.trim()) {
      setErrorMsg("Vui lòng nhập địa chỉ chi tiết (số nhà, ấp/khu vực, đường...).");
      return;
    }
    if (!needDescription.trim() || needDescription.trim().length < 10) {
      setErrorMsg("Vui lòng mô tả hoàn cảnh và nhu cầu hỗ trợ rõ ràng (ít nhất 10 ký tự).");
      return;
    }

    const latNum = latitude.trim() ? Number(latitude.trim()) : null;
    const lngNum = longitude.trim() ? Number(longitude.trim()) : null;
    if ((latNum !== null) !== (lngNum !== null)) {
      setErrorMsg("Vui lòng nhập đầy đủ cả Vĩ độ và Kinh độ, hoặc để trống cả hai.");
      return;
    }
    if (
      latNum !== null &&
      lngNum !== null &&
      (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180)
    ) {
      setErrorMsg("Tọa độ GPS chưa hợp lệ.");
      return;
    }

    if (!consent) {
      setErrorMsg("Vui lòng đồng ý cho phép Ủy ban MTTQ tiếp nhận và xác minh hồ sơ.");
      return;
    }

    const payload: PublicRequestCreatePayload = {
      contactName: contactName.trim(),
      phone: phone.trim(),
      needCategory,
      needDescription: needDescription.trim(),
      address: address.trim(),
      provinceCode: DEFAULT_CANTHO_PROVINCE_CODE,
      wardCode,
      ...(latNum !== null && lngNum !== null ? { latitude: latNum, longitude: lngNum } : {}),
      ...(photos.length > 0
        ? {
            evidencePhotos: photos.map(({ fileName, fileContentBase64, mimeType, fileSize }) => ({
              fileName,
              fileContentBase64,
              mimeType,
              fileSize
            }))
          }
        : {}),
      consent: true,
      source: "ZALO_OA"
    };

    setSubmitting(true);
    try {
      const res = await publicApi.submitRequest(payload);
      setReceiptCode(res.receiptCode);
      void showAppToast("Đã gửi đề nghị hỗ trợ thành công!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể gửi đề nghị hỗ trợ lúc này.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page className="zma-page-pad min-h-screen bg-[#fffaf5]">
      <TopBar
        title="Đề nghị hỗ trợ khó khăn"
        subtitle="Chuyển thẳng về Xã/Phường xác minh"
        showBack
      />

      <div className="space-y-3.5 px-3.5 pt-3">
        {receiptCode ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 text-center shadow-sm">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
              <CheckCircle2 size={30} />
            </div>
            <h2 className="m-0 mt-3 text-base font-extrabold text-slate-900">
              Đã tiếp nhận đề nghị hỗ trợ!
            </h2>
            <p className="m-0 mt-1.5 text-xs leading-5 text-slate-600">
              Hồ sơ của bạn đã được tự động chuyển về Ủy ban MTTQ Xã/Phường tương ứng để cán bộ phụ trách xác minh và kết nối nguồn lực.
            </p>

            <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50/70 p-3">
              <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-[#9a2810]">
                Mã biên nhận hồ sơ
              </p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <span className="text-lg font-extrabold tracking-wider text-slate-900">{receiptCode}</span>
                <button
                  type="button"
                  onClick={() => void copyToClipboard(receiptCode, "Đã sao chép mã biên nhận")}
                  className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-xs font-bold text-[#b93815] active:scale-95"
                >
                  <Copy size={13} /> Chép
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setReceiptCode(null);
                  setNeedDescription("");
                  setPhotos([]);
                }}
                className="rounded-xl border border-orange-200 bg-orange-50 py-2.5 text-xs font-bold text-[#9a2810]"
              >
                Gửi hồ sơ khác
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="rounded-xl border-0 bg-[#b93815] py-2.5 text-xs font-bold text-white"
              >
                Về trang chủ
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs">
            <div className="rounded-xl bg-amber-50/80 px-3 py-2.5 text-[11.5px] leading-4 text-amber-950 ring-1 ring-amber-200/80">
              Hồ sơ gửi từ Zalo Mini App sẽ được tự động phân công về đúng <strong>Xã/Phường TP. Cần Thơ</strong> bạn chọn để xác minh và công khai kêu gọi hỗ trợ.
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Họ và tên người cần hỗ trợ / người liên hệ <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Nhập họ tên đầy đủ"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Số điện thoại liên hệ <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Nhóm nhu cầu hỗ trợ <span className="text-rose-600">*</span>
                </label>
                <select
                  value={needCategory}
                  onChange={(e) => setNeedCategory(e.target.value as NeedCategory)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                >
                  {NEED_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Location section */}
            <div className="space-y-2.5 rounded-xl border border-orange-100 bg-orange-50/35 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9a2810]">
                  <MapPin size={14} /> Địa chỉ tại TP. Cần Thơ
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600 ring-1 ring-orange-200">
                  TP. Cần Thơ
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Xã / Phường <span className="text-rose-600">*</span>
                </label>
                {loadingWards ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
                    <Spinner visible /> Đang tải danh sách 103 xã/phường...
                  </div>
                ) : (
                  <select
                    value={wardCode}
                    onChange={(e) => setWardCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#b93815]"
                    required
                  >
                    <option value="">-- Chọn Xã / Phường --</option>
                    {wards.map((w) => (
                      <option key={w.code} value={w.code}>
                        {w.fullName || w.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Địa chỉ chi tiết (Ấp/Khu vực, số nhà, đường) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="VD: Số 12, Khu vực 3, đường..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815]"
                  required
                />
              </div>

              {/* 1-tap GPS */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">Tọa độ bản đồ (không bắt buộc)</label>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={() => void handleGetGps()}
                    className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#b93815] active:scale-95 disabled:opacity-60"
                  >
                    <Crosshair size={13} />
                    <span>{locating ? "Đang định vị..." : "Lấy vị trí hiện tại"}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="Vĩ độ (VD: 10.0342)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#b93815]"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="Kinh độ (VD: 105.7875)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#b93815]"
                  />
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Mô tả hoàn cảnh & nhu cầu hỗ trợ <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={4}
                value={needDescription}
                onChange={(e) => setNeedDescription(e.target.value)}
                placeholder="Mô tả hoàn cảnh gia đình, tình trạng nhà ở / sức khỏe / sinh kế và nội dung mong muốn được hỗ trợ..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                required
              />
            </div>

            {/* Evidence photos (optional, max 3) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  Hình ảnh minh chứng (không bắt buộc, tối đa {MAX_PHOTOS} ảnh)
                </label>
                <span className="text-[11px] font-semibold text-slate-400">
                  {photos.length}/{MAX_PHOTOS}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {photos.map((p, idx) => (
                  <div
                    key={`${p.fileName}-${idx}`}
                    className="relative aspect-square overflow-hidden rounded-xl border border-orange-200 bg-slate-100"
                  >
                    <img src={p.previewDataUrl} alt={p.fileName} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      aria-label="Xóa ảnh"
                      onClick={() => removePhoto(idx)}
                      className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full border-0 bg-slate-900/75 text-white"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}

                {photos.length < MAX_PHOTOS ? (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-orange-300 bg-orange-50/50 text-center text-[#9a2810] active:scale-95">
                    <Camera size={20} />
                    <span className="text-[10.5px] font-bold">Thêm ảnh</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handlePhotoChange(e)}
                      className="hidden"
                    />
                  </label>
                ) : null}
              </div>
            </div>

            {/* Consent */}
            <label className="flex items-start gap-2.5 rounded-xl bg-orange-50/60 p-3 text-[11.5px] leading-4 text-slate-700">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#b93815]"
              />
              <span>
                Tôi cam đoan thông tin kê khai là trung thực và đồng ý cho Ủy ban MTTQ TP. Cần Thơ xác minh, kết nối nguồn lực hỗ trợ cộng đồng.
              </span>
            </label>

            {errorMsg ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-0 bg-gradient-to-r from-[#b91c1c] to-[#c94a18] py-3.5 text-sm font-extrabold text-white shadow-md active:scale-[0.99] disabled:opacity-60"
            >
              <HeartHandshake size={17} />
              <span>{submitting ? "Đang gửi hồ sơ..." : "Gửi đề nghị hỗ trợ"}</span>
            </button>
          </form>
        )}
      </div>

      <BottomNav />
    </Page>
  );
}
