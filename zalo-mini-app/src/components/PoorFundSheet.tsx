import { copyToClipboard } from "@/services/zalo";
import type { PoorFundAccount } from "@/types/social-assistance";
import { Check, Copy, HandHeart, Landmark, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Sheet, useNavigate } from "zmp-ui";

interface PoorFundSheetProps {
  visible: boolean;
  onClose: () => void;
  accounts: PoorFundAccount[];
}

export default function PoorFundSheet({ visible, onClose, accounts }: PoorFundSheetProps) {
  const navigate = useNavigate();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const list =
    accounts.length > 0
      ? accounts
      : [
          {
            accountName: 'ỦY BAN MTTQ VIỆT NAM TP. CẦN THƠ – QUỸ "VÌ NGƯỜI NGHÈO"',
            bankName: "Kho bạc Nhà nước khu vực / Ngân hàng TMCP theo cấu hình đơn vị",
            accountNumber: "Đang cập nhật theo thông báo chính thức",
            transferNote: "Ung ho Quy Vi nguoi ngheo TP Can Tho",
            qrImageUrl: ""
          }
        ];

  const active = list[Math.min(selectedIdx, list.length - 1)] ?? list[0];

  const handleCopy = async (value: string, key: string, label: string) => {
    const ok = await copyToClipboard(value, `Đã sao chép ${label}`);
    if (ok) {
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose>
      <div className="max-h-[82vh] overflow-y-auto px-4 pb-6 pt-2">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-50 text-[#b93815] ring-1 ring-orange-200">
              <Landmark size={18} />
            </span>
            <div>
              <h2 className="m-0 text-sm font-extrabold text-slate-900">Thông tin chuyển khoản ủng hộ</h2>
              <p className="m-0 text-[11px] font-medium text-slate-500">Quỹ &ldquo;Vì người nghèo&rdquo; TP. Cần Thơ</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
            <ShieldCheck size={12} />
            Chính thức
          </span>
        </div>

        {list.length > 1 ? (
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
            {list.map((acc, idx) => (
              <button
                key={acc.id || idx}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  idx === selectedIdx
                    ? "border-[#b93815] bg-[#b93815] text-white"
                    : "border-orange-200 bg-orange-50/70 text-[#9a2810]"
                }`}
              >
                Tài khoản {idx + 1}
              </button>
            ))}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-orange-200/90 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-[#8f2110] via-[#b93815] to-[#d97706] px-4 py-3 text-white">
            <p className="m-0 text-[10.5px] font-bold uppercase tracking-wider text-amber-100">
              Ủy ban MTTQ Việt Nam TP. Cần Thơ
            </p>
            <p className="m-0 mt-0.5 text-xs font-extrabold leading-snug">{active.accountName}</p>
          </div>

          <div className="space-y-3 p-4">
            {active.qrImageUrl ? (
              <div className="flex justify-center">
                <img
                  src={active.qrImageUrl}
                  alt="Mã QR chuyển khoản Quỹ Vì người nghèo"
                  className="h-52 w-52 rounded-xl border border-orange-100 object-contain p-1.5 shadow-xs"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-orange-200 bg-orange-50/40 py-6 text-center text-xs text-slate-500">
                <Landmark size={24} className="mb-1.5 text-orange-400" />
                <span>Đơn vị chưa tải ảnh mã QR cho tài khoản này</span>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 p-3">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Số tài khoản</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="break-all text-base font-extrabold tracking-wide text-slate-900">
                  {active.accountNumber || "Đang cập nhật"}
                </span>
                {active.accountNumber ? (
                  <button
                    type="button"
                    onClick={() => void handleCopy(active.accountNumber, "acct", "số tài khoản")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#b93815] active:scale-95"
                  >
                    {copiedField === "acct" ? <Check size={13} /> : <Copy size={13} />}
                    {copiedField === "acct" ? "Đã chép" : "Sao chép"}
                  </button>
                ) : null}
              </div>
              {active.bankName ? (
                <p className="m-0 mt-1.5 text-xs text-slate-600">{active.bankName}</p>
              ) : null}
            </div>

            {active.transferNote ? (
              <div className="rounded-xl bg-orange-50/70 p-3 ring-1 ring-orange-200/70">
                <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-[#9a2810]">
                  Nội dung chuyển khoản
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{active.transferNote}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(active.transferNote, "note", "nội dung chuyển khoản")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#b93815] active:scale-95"
                  >
                    {copiedField === "note" ? <Check size={13} /> : <Copy size={13} />}
                    {copiedField === "note" ? "Đã chép" : "Sao chép"}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            navigate("/pledge");
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-0 bg-gradient-to-r from-[#b91c1c] to-[#c94a18] px-4 py-3 text-sm font-bold text-white shadow-md active:scale-[0.99]"
        >
          <HandHeart size={17} />
          <span>Đăng ký ghi nhận ủng hộ trực tuyến</span>
        </button>
      </div>
    </Sheet>
  );
}
