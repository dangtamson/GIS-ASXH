import BottomNav from "@/components/BottomNav";
import PoorFundSheet from "@/components/PoorFundSheet";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import { showAppToast, tryGetZaloUserName } from "@/services/zalo";
import type {
  DonorType,
  PledgeType,
  PoorFundAccount,
  PublicPledgeCreatePayload,
  PublicProgram,
  PublicTarget
} from "@/types/social-assistance";
import { formatVnd } from "@/utils/format";
import {
  Building2,
  CheckCircle2,
  Gift,
  HandHeart,
  Landmark,
  User,
  Wallet
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Page, Spinner, useNavigate, useSearchParams } from "zmp-ui";

const AMOUNT_PRESETS = [500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000];

export default function PledgePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialProgramId = searchParams.get("programId") || "";
  const initialRequestId = searchParams.get("requestId") || "";

  const [programs, setPrograms] = useState<PublicProgram[]>([]);
  const [verifiedRequests, setVerifiedRequests] = useState<PublicTarget[]>([]);
  const [fundAccounts, setFundAccounts] = useState<PoorFundAccount[]>([]);
  const [fundSheetOpen, setFundSheetOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [targetMode, setTargetMode] = useState<"program" | "request">(
    initialRequestId ? "request" : "program"
  );
  const [programId, setProgramId] = useState(initialProgramId);
  const [requestId, setRequestId] = useState(initialRequestId);
  const [donorType, setDonorType] = useState<DonorType>("INDIVIDUAL");
  const [donorName, setDonorName] = useState("");
  const [donorAddress, setDonorAddress] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [pledgeType, setPledgeType] = useState<PledgeType>("CASH");
  const [amountInput, setAmountInput] = useState("1000000");
  const [itemDescription, setItemDescription] = useState("");
  const [donorNote, setDonorNote] = useState("");
  const [consent, setConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [progs, tgts, ov, zaloName] = await Promise.all([
          publicApi.getPrograms(),
          publicApi.getTargets(),
          publicApi.getOverview(),
          tryGetZaloUserName()
        ]);
        if (!active) return;
        setPrograms(progs);
        const reqs = tgts.filter(
          (t) => t.sourceKind === "REQUEST" && (t.canPledge || t.requestStatus === "VERIFIED")
        );
        setVerifiedRequests(reqs);

        const accounts =
          ov.fundAccounts && ov.fundAccounts.length > 0
            ? ov.fundAccounts
            : ov.fundAccount
              ? [ov.fundAccount]
              : [];
        setFundAccounts(accounts);

        if (!initialProgramId && !initialRequestId && progs.length > 0) {
          setProgramId(progs[0].id);
        }
        if (initialRequestId && reqs.length > 0) {
          const match = reqs.find(
            (r) => r.requestId === initialRequestId || r.id === initialRequestId || r.id === `req:${initialRequestId}`
          );
          if (match) {
            setRequestId(match.requestId || match.id.replace(/^req:/, ""));
          }
        }
        if (zaloName) {
          setDonorName((prev) => prev || zaloName);
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [initialProgramId, initialRequestId]);

  const parsedAmount = useMemo(() => {
    const digits = amountInput.replace(/[^\d]/g, "");
    return digits ? Number(digits) : 0;
  }, [amountInput]);

  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === programId) ?? null,
    [programs, programId]
  );

  const selectedRequest = useMemo(
    () =>
      verifiedRequests.find(
        (r) => (r.requestId || r.id.replace(/^req:/, "")) === requestId
      ) ?? null,
    [verifiedRequests, requestId]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const chosenProgramId = targetMode === "program" ? programId.trim() : "";
    const chosenRequestId = targetMode === "request" ? requestId.trim() : "";

    if (!chosenProgramId && !chosenRequestId) {
      setErrorMsg(
        targetMode === "program"
          ? "Vui lòng chọn chương trình vận động cần ủng hộ."
          : "Vui lòng chọn trường hợp khó khăn đã xác minh cần hỗ trợ."
      );
      return;
    }
    if (!donorName.trim()) {
      setErrorMsg("Vui lòng nhập họ tên cá nhân hoặc tên đơn vị ủng hộ.");
      return;
    }
    if (!contactPhone.trim() || contactPhone.trim().length < 8) {
      setErrorMsg("Vui lòng nhập số điện thoại liên hệ hợp lệ.");
      return;
    }
    if (pledgeType === "CASH" && parsedAmount <= 0) {
      setErrorMsg("Vui lòng nhập số tiền dự kiến ủng hộ lớn hơn 0.");
      return;
    }
    if (pledgeType === "IN_KIND" && !itemDescription.trim()) {
      setErrorMsg("Vui lòng mô tả hiện vật, hàng hóa dự kiến ủng hộ.");
      return;
    }
    if (!consent) {
      setErrorMsg("Vui lòng xác nhận đồng ý để Ủy ban MTTQ tiếp nhận và liên hệ.");
      return;
    }

    const payload: PublicPledgeCreatePayload = {
      ...(chosenProgramId ? { programId: chosenProgramId } : {}),
      ...(chosenRequestId ? { requestId: chosenRequestId } : {}),
      donorType,
      donorName: donorName.trim(),
      ...(donorAddress.trim() ? { donorAddress: donorAddress.trim() } : {}),
      contactPhone: contactPhone.trim(),
      ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
      pledgeType,
      ...(pledgeType === "CASH"
        ? { pledgedAmount: parsedAmount }
        : { itemDescription: itemDescription.trim() }),
      ...(donorNote.trim() ? { donorNote: donorNote.trim() } : {}),
      consent: true
    };

    setSubmitting(true);
    try {
      const res = await publicApi.submitPledge(payload);
      setSubmittedId(res.id || "OK");
      void showAppToast("Đã gửi đăng ký ủng hộ thành công!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể gửi đăng ký lúc này, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page className="zma-page-pad min-h-screen bg-[#fffaf5]">
      <TopBar title="Đăng ký ủng hộ trực tuyến" subtitle="Ủy ban MTTQ Việt Nam TP. Cần Thơ" />

      <div className="space-y-3.5 px-3.5 pt-3">
        {/* Quick banner to open Poor Fund QR */}
        <button
          type="button"
          onClick={() => setFundSheetOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-3 text-left shadow-xs active:scale-[0.99]"
        >
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b93815] text-white shadow-xs">
              <Landmark size={18} />
            </span>
            <div>
              <p className="m-0 text-xs font-extrabold text-[#7c1d12]">
                Tài khoản Quỹ &ldquo;Vì người nghèo&rdquo;
              </p>
              <p className="m-0 mt-0.5 text-[11px] text-slate-600">
                Xem mã QR & sao chép số tài khoản chuyển khoản
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#b93815] ring-1 ring-orange-200">
            Xem QR
          </span>
        </button>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner visible />
          </div>
        ) : submittedId ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 text-center shadow-sm">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
              <CheckCircle2 size={30} />
            </div>
            <h2 className="m-0 mt-3 text-base font-extrabold text-slate-900">
              Trân trọng cảm ơn tấm lòng của Quý vị!
            </h2>
            <p className="m-0 mt-1.5 text-xs leading-5 text-slate-600">
              Đăng ký ủng hộ của <strong>{donorName}</strong> đã được ghi nhận trên hệ thống Ủy ban MTTQ TP. Cần Thơ.
              Cán bộ điều phối sẽ liên hệ xác nhận trong thời gian sớm nhất.
            </p>
            {selectedProgram ? (
              <div className="mt-3 rounded-xl bg-orange-50/70 px-3 py-2 text-xs text-[#9a2810]">
                Chương trình: <strong>{selectedProgram.title}</strong>
              </div>
            ) : selectedRequest ? (
              <div className="mt-3 rounded-xl bg-orange-50/70 px-3 py-2 text-xs text-[#9a2810]">
                Trường hợp: <strong>{selectedRequest.name}</strong>
              </div>
            ) : null}

            <div className="mt-4 space-y-2">
              {pledgeType === "CASH" ? (
                <button
                  type="button"
                  onClick={() => setFundSheetOpen(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-0 bg-[#b93815] py-3 text-xs font-extrabold text-white shadow-sm active:scale-[0.99]"
                >
                  <Landmark size={15} />
                  <span>Xem mã QR chuyển khoản ngay</span>
                </button>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedId(null);
                    setDonorNote("");
                    setItemDescription("");
                  }}
                  className="rounded-xl border border-orange-200 bg-orange-50 py-2.5 text-xs font-bold text-[#9a2810]"
                >
                  Đăng ký thêm
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700"
                >
                  Về trang chủ
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs">
            {/* Target selection mode */}
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-800">
                1. Đối tượng tiếp nhận ủng hộ <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetMode("program")}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    targetMode === "program"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Chương trình ({programs.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetMode("request");
                    if (!requestId && verifiedRequests.length > 0) {
                      const first = verifiedRequests[0];
                      setRequestId(first.requestId || first.id.replace(/^req:/, ""));
                    }
                  }}
                  disabled={verifiedRequests.length === 0}
                  className={`rounded-xl border py-2 text-xs font-bold transition disabled:opacity-45 ${
                    targetMode === "request"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Trường hợp khó khăn ({verifiedRequests.length})
                </button>
              </div>

              {targetMode === "program" ? (
                <select
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                >
                  <option value="">-- Chọn chương trình vận động --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.isFeatured ? "★ " : ""}
                      {p.title}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={requestId}
                  onChange={(e) => setRequestId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                >
                  <option value="">-- Chọn trường hợp đã xác minh --</option>
                  {verifiedRequests.map((r) => {
                    const idVal = r.requestId || r.id.replace(/^req:/, "");
                    return (
                      <option key={idVal} value={idVal}>
                        {r.name} {r.wardName ? `(${r.wardName})` : ""}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {/* Donor Type */}
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-800">
                2. Thông tin nhà hảo tâm / đơn vị
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDonorType("INDIVIDUAL")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    donorType === "INDIVIDUAL"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <User size={14} /> Cá nhân
                </button>
                <button
                  type="button"
                  onClick={() => setDonorType("ORGANIZATION")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    donorType === "ORGANIZATION"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Building2 size={14} /> Tổ chức / DN
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {donorType === "ORGANIZATION" ? "Tên tổ chức / doanh nghiệp" : "Họ và tên"}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  placeholder={donorType === "ORGANIZATION" ? "VD: Công ty TNHH ..." : "Nhập họ tên của bạn"}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Số điện thoại <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Email (không bắt buộc)</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Địa chỉ (không bắt buộc)</label>
                <input
                  type="text"
                  value={donorAddress}
                  onChange={(e) => setDonorAddress(e.target.value)}
                  placeholder="Số nhà, đường, xã/phường, TP. Cần Thơ"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                />
              </div>
            </div>

            {/* Pledge Type */}
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-800">
                3. Hình thức ủng hộ <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPledgeType("CASH")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    pledgeType === "CASH"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Wallet size={14} /> Tiền mặt / CK
                </button>
                <button
                  type="button"
                  onClick={() => setPledgeType("IN_KIND")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    pledgeType === "IN_KIND"
                      ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Gift size={14} /> Hiện vật / Hàng hóa
                </button>
              </div>

              {pledgeType === "CASH" ? (
                <div className="mt-2.5 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={parsedAmount ? parsedAmount.toLocaleString("vi-VN") : ""}
                      onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ""))}
                      placeholder="Nhập số tiền (VNĐ)"
                      className="w-full rounded-xl border border-orange-200 bg-orange-50/40 px-3 py-2.5 pr-14 text-sm font-extrabold text-[#9a2810] outline-none focus:border-[#b93815] focus:bg-white"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                      VNĐ
                    </span>
                  </div>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {AMOUNT_PRESETS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAmountInput(String(val))}
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                          parsedAmount === val
                            ? "border-[#b93815] bg-[#b93815] text-white"
                            : "border-orange-200 bg-white text-[#9a2810]"
                        }`}
                      >
                        {formatVnd(val)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <textarea
                  rows={3}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder="Mô tả loại hiện vật, số lượng, thời gian dự kiến trao tặng (VD: 500 kg gạo, 100 phần quà Tết...)"
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
                />
              )}
            </div>

            {/* Donor note */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Ghi chú / Lời nhắn (không bắt buộc)</label>
              <textarea
                rows={2}
                value={donorNote}
                onChange={(e) => setDonorNote(e.target.value)}
                placeholder="Ghi chú thêm cho Ban vận động (VD: mong muốn phối hợp đi trao trực tiếp...)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 outline-none focus:border-[#b93815] focus:bg-white"
              />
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
                Tôi đồng ý cung cấp thông tin trên để Ủy ban MTTQ Việt Nam TP. Cần Thơ tiếp nhận, xác nhận và công khai minh bạch kết quả ủng hộ theo quy định.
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
              <HandHeart size={17} />
              <span>{submitting ? "Đang gửi đăng ký..." : "Gửi đăng ký ủng hộ"}</span>
            </button>
          </form>
        )}
      </div>

      <PoorFundSheet
        visible={fundSheetOpen}
        onClose={() => setFundSheetOpen(false)}
        accounts={fundAccounts}
      />

      <BottomNav />
    </Page>
  );
}
