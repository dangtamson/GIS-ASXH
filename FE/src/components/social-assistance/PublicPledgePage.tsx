"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet, publicApiPost } from "@/lib/public-api";
import { createSocialAssistanceIdempotencyKey } from "@/lib/social-assistance-utils";
import type {
    PublicPortalOverviewResponse,
    SocialAssistancePledgeType,
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget
} from "@/types/social-assistance";
import { Alert, Button, Checkbox, Form, Input, InputNumber, Result, Select, Spin, Tag, Typography } from "antd";
import { ArrowLeft, FolderHeart, HandHeart, HeartHandshake, Landmark, MapPin, Send } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import PoorFundTransferCard from "./PoorFundTransferCard";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

type FormValues = {
    programId?: string;
    requestId?: string;
    donorType: "INDIVIDUAL" | "ORGANIZATION";
    donorName: string;
    donorAddress?: string;
    contactPhone: string;
    contactEmail?: string;
    pledgeType: SocialAssistancePledgeType;
    pledgedAmount?: number;
    itemDescription?: string;
    donorNote?: string;
    consent: true;
};

export default function PublicPledgePage({ slug }: { slug: string }) {
    const [form] = Form.useForm<FormValues>();
    const searchParams = useSearchParams();
    const initialProgramId = searchParams.get("programId") || undefined;
    const initialRequestId = searchParams.get("requestId") || undefined;
    const pledgeType = Form.useWatch("pledgeType", form);
    const selectedRequestId = Form.useWatch("requestId", form);

    const [targetMode, setTargetMode] = useState<"program" | "request">(initialRequestId ? "request" : "program");
    const [mobileSection, setMobileSection] = useState<"form" | "fund">("form");
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [verifiedRequests, setVerifiedRequests] = useState<SocialAssistanceProgramTarget[]>([]);
    const [overview, setOverview] = useState<PublicPortalOverviewResponse | null>(null);
    const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [pledgeReference, setPledgeReference] = useState<string | null>(null);
    const [pledgeError, setPledgeError] = useState<string | null>(null);

    const idempotencyKey = useRef(createSocialAssistanceIdempotencyKey());
    const failedSubmission = useRef(false);

    const loading = loadedSlug !== slug;
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    useEffect(() => {
        let active = true;
        void Promise.allSettled([
            publicApiGet<{ items: SocialAssistanceProgram[] }>(endpoints.socialAssistance.publicPrograms(slug)),
            publicApiGet<{ items: SocialAssistanceProgramTarget[] }>(endpoints.socialAssistance.publicTargets(slug)),
            publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug))
        ]).then(([programsRes, targetsRes, overviewRes]) => {
            if (!active) return;
            if (programsRes.status === "fulfilled") {
                const list = programsRes.value.items ?? [];
                setPrograms(list);
                if (initialProgramId && list.some((p) => p.id === initialProgramId)) {
                    form.setFieldValue("programId", initialProgramId);
                }
            }
            if (targetsRes.status === "fulfilled") {
                const reqList = (targetsRes.value.items ?? []).filter(
                    (item) => item.sourceKind === "REQUEST" && item.requestStatus === "VERIFIED"
                );
                setVerifiedRequests(reqList);
                if (initialRequestId) {
                    const matched = reqList.find(
                        (item) => item.requestId === initialRequestId || item.id === `req:${initialRequestId}`
                    );
                    if (matched) {
                        setTargetMode("request");
                        form.setFieldValue("requestId", matched.requestId || initialRequestId);
                    }
                }
            }
            if (overviewRes.status === "fulfilled") {
                setOverview(overviewRes.value);
            }
            setLoadedSlug(slug);
        });
        return () => { active = false; };
    }, [form, initialProgramId, initialRequestId, slug]);

    const selectedVerifiedRequest = useMemo(
        () =>
            verifiedRequests.find(
                (item) => (item.requestId || item.id.replace(/^req:/, "")) === selectedRequestId
            ) ?? null,
        [selectedRequestId, verifiedRequests]
    );

    const handleValuesChange = () => {
        setPledgeError(null);
        if (failedSubmission.current) {
            idempotencyKey.current = createSocialAssistanceIdempotencyKey();
            failedSubmission.current = false;
        }
    };

    const submitPledge = async () => {
        try {
            const values = await form.validateFields();
            setSubmitting(true);
            setPledgeError(null);
            const payload = {
                ...values,
                programId: targetMode === "program" ? values.programId : undefined,
                requestId: targetMode === "request" ? values.requestId : undefined
            };
            const response = await publicApiPost<{ pledgeId: string }>(
                endpoints.socialAssistance.publicPledge(slug),
                payload,
                { "Idempotency-Key": idempotencyKey.current }
            );
            setPledgeReference(response.pledgeId);
            form.resetFields();
            failedSubmission.current = false;
        } catch (submitError) {
            if (submitError instanceof Error && "errorFields" in submitError) return;
            failedSubmission.current = true;
            setPledgeError(submitError instanceof Error ? submitError.message : "Không thể gửi đăng ký ủng hộ.");
        } finally {
            setSubmitting(false);
        }
    };

    if (pledgeReference) {
        return (
            <PublicAssistanceLayout slug={slug} title="Đăng ký ủng hộ thành công" badge="Tiếp nhận thành công">
                <section className="mx-auto max-w-2xl rounded-2xl border border-orange-200/80 bg-white p-6 shadow-sm sm:p-10">
                    <Result
                        status="success"
                        title="Đã tiếp nhận đăng ký ủng hộ"
                        subTitle="Cảm ơn tấm lòng của Quý đơn vị / cá nhân! Cán bộ Ủy ban MTTQ Việt Nam TP. Cần Thơ sẽ liên hệ xác nhận và phối hợp tiếp nhận trong thời gian sớm nhất."
                        extra={
                            <div className="space-y-4">
                                <div className="inline-flex flex-col items-center gap-1 rounded-xl border border-orange-200 bg-orange-50/70 px-5 py-3">
                                    <span className="text-xs font-medium text-[#9a2810]">Mã tham chiếu đăng ký</span>
                                    <Typography.Text copyable className="break-all font-mono text-base font-bold text-[#7c1d12]">
                                        {pledgeReference}
                                    </Typography.Text>
                                </div>
                                <div className="flex flex-col justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                                    <Link href={`${basePath}/chuong-trinh`} className="w-full sm:w-auto">
                                        <Button block icon={<ArrowLeft size={15} />}>Xem chương trình vận động</Button>
                                    </Link>
                                    <Button
                                        type="primary"
                                        className="w-full sm:w-auto"
                                        onClick={() => {
                                            setPledgeReference(null);
                                            idempotencyKey.current = createSocialAssistanceIdempotencyKey();
                                        }}
                                    >
                                        Đăng ký thêm lượt ủng hộ mới
                                    </Button>
                                </div>
                            </div>
                        }
                    />
                </section>
            </PublicAssistanceLayout>
        );
    }

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Đăng ký ủng hộ An sinh Xã hội"
            badge="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
            subtitle="Cá nhân, doanh nghiệp, nhà hảo tâm đăng ký ủng hộ theo chương trình vận động hoặc chuyển khoản trực tiếp vào Quỹ Vì người nghèo."
        >
            <Spin spinning={loading}>
                {/* Mobile-only quick tab switcher so donors can jump directly between Form and Bank QR without scrolling */}
                <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-orange-50/90 p-1 ring-1 ring-orange-200/70 lg:hidden">
                    <button
                        type="button"
                        onClick={() => setMobileSection("form")}
                        className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition-all ${
                            mobileSection === "form"
                                ? "bg-white text-[#b93815] shadow-xs ring-1 ring-orange-200/80"
                                : "text-slate-600"
                        }`}
                    >
                        <HandHeart size={15} className="shrink-0" />
                        <span>Đăng ký ủng hộ</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setMobileSection("fund")}
                        className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition-all ${
                            mobileSection === "fund"
                                ? "bg-white text-[#b93815] shadow-xs ring-1 ring-orange-200/80"
                                : "text-slate-600"
                        }`}
                    >
                        <Landmark size={15} className="shrink-0" />
                        <span>STK &amp; QR Quỹ</span>
                    </button>
                </div>

                <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,.9fr)] lg:gap-6">
                    {/* Left Column: Dedicated Pledge Registration Form */}
                    <section
                        className={`min-w-0 overflow-hidden rounded-2xl border border-orange-200/70 bg-white shadow-xs ${
                            mobileSection === "fund" ? "hidden lg:block" : "block"
                        }`}
                    >
                        <div className="flex items-center gap-3 border-b border-orange-100 bg-orange-50/40 px-4 py-3.5 sm:px-6 sm:py-4">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#b93815] to-[#d9531e] text-white shadow-xs sm:h-10 sm:w-10">
                                <HandHeart size={19} />
                            </span>
                            <div className="min-w-0">
                                <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                                    Biểu mẫu đăng ký ủng hộ trực tuyến
                                </h2>
                                <p className="!m-0 text-xs text-slate-500">
                                    Đóng góp tiền mặt hoặc hiện vật đồng hành cùng chương trình &amp; hoàn cảnh khó khăn
                                </p>
                            </div>
                        </div>

                        <div className="p-4 sm:p-6">
                            {pledgeError ? (
                                <Alert type="error" showIcon message={pledgeError} className="!mb-4 !rounded-xl" />
                            ) : null}

                            <Form
                                form={form}
                                layout="vertical"
                                initialValues={{
                                    donorType: "ORGANIZATION",
                                    pledgeType: "CASH",
                                    programId: initialProgramId,
                                    requestId: initialRequestId
                                }}
                                onValuesChange={handleValuesChange}
                            >
                                <div className="mb-4">
                                    <p className="!mb-2 text-sm font-semibold text-slate-800">Mục tiêu ủng hộ</p>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setTargetMode("program");
                                                setPledgeError(null);
                                            }}
                                            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                                targetMode === "program"
                                                    ? "border-[#b93815] bg-orange-50/75 text-[#7c1d12] shadow-2xs ring-1 ring-[#b93815]/25"
                                                    : "border-slate-200 bg-white text-slate-700 hover:border-orange-200 hover:bg-orange-50/30"
                                            }`}
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <FolderHeart
                                                    size={16}
                                                    className={targetMode === "program" ? "shrink-0 text-[#b93815]" : "shrink-0 text-slate-400"}
                                                />
                                                <span className="truncate text-xs font-bold sm:text-sm">
                                                    Chương trình vận động
                                                </span>
                                            </span>
                                            <span
                                                className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                                                    targetMode === "program"
                                                        ? "bg-[#b93815] text-white"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {programs.length}
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setTargetMode("request");
                                                setPledgeError(null);
                                            }}
                                            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                                targetMode === "request"
                                                    ? "border-[#b93815] bg-orange-50/75 text-[#7c1d12] shadow-2xs ring-1 ring-[#b93815]/25"
                                                    : "border-slate-200 bg-white text-slate-700 hover:border-orange-200 hover:bg-orange-50/30"
                                            }`}
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <HeartHandshake
                                                    size={16}
                                                    className={targetMode === "request" ? "shrink-0 text-[#b93815]" : "shrink-0 text-slate-400"}
                                                />
                                                <span className="truncate text-xs font-bold sm:text-sm">
                                                    Trường hợp đã xác minh
                                                </span>
                                            </span>
                                            <span
                                                className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                                                    targetMode === "request"
                                                        ? "bg-[#b93815] text-white"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {verifiedRequests.length}
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                {targetMode === "program" ? (
                                    <Form.Item
                                        label="Chọn chương trình vận động muốn ủng hộ"
                                        name="programId"
                                        rules={[{ required: true, message: "Vui lòng chọn chương trình vận động" }]}
                                    >
                                        <Select
                                            showSearch
                                            optionFilterProp="label"
                                            placeholder="Chọn chương trình đang vận động..."
                                            options={programs.map((program) => ({
                                                value: program.id,
                                                label: program.title
                                            }))}
                                        />
                                    </Form.Item>
                                ) : (
                                    <div className="space-y-3">
                                        <Form.Item
                                            label="Chọn trường hợp yêu cầu hỗ trợ đã xác minh"
                                            name="requestId"
                                            rules={[{ required: true, message: "Vui lòng chọn trường hợp đã xác minh" }]}
                                            className="!mb-2"
                                        >
                                            <Select
                                                showSearch
                                                optionFilterProp="label"
                                                placeholder="Chọn trường hợp đã xác minh cần chung tay hỗ trợ..."
                                                options={verifiedRequests.map((item) => {
                                                    const id = item.requestId || item.id.replace(/^req:/, "");
                                                    return {
                                                        value: id,
                                                        label: `${item.name}${item.wardName ? ` (${item.wardName})` : ""}`
                                                    };
                                                })}
                                            />
                                        </Form.Item>

                                        {selectedVerifiedRequest ? (
                                            <div className="mb-4 rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 text-xs">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Tag color="volcano" className="!m-0">Đã xác minh</Tag>
                                                    <span className="font-bold text-slate-900">{selectedVerifiedRequest.name}</span>
                                                </div>
                                                <p className="!mb-0 !mt-1.5 flex items-center gap-1 text-slate-600">
                                                    <MapPin size={12} className="text-red-600" />
                                                    <span>{selectedVerifiedRequest.address || selectedVerifiedRequest.wardName || "TP. Cần Thơ"}</span>
                                                </p>
                                                {selectedVerifiedRequest.description ? (
                                                    <p className="!mb-0 !mt-1.5 line-clamp-3 leading-5 text-slate-700">
                                                        {selectedVerifiedRequest.description}
                                                    </p>
                                                ) : null}
                                            </div>
                                        ) : null}
                                    </div>
                                )}

                                <div className="grid gap-x-4 sm:grid-cols-2">
                                    <Form.Item
                                        label="Hình thức nhà tài trợ"
                                        name="donorType"
                                        rules={[{ required: true }]}
                                    >
                                        <Select
                                            options={[
                                                { value: "ORGANIZATION", label: "Tổ chức / Doanh nghiệp" },
                                                { value: "INDIVIDUAL", label: "Cá nhân / Nhà hảo tâm" }
                                            ]}
                                        />
                                    </Form.Item>
                                    <Form.Item
                                        label="Tên cá nhân / Đơn vị ủng hộ"
                                        name="donorName"
                                        rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên nhà tài trợ" }]}
                                    >
                                        <Input maxLength={255} placeholder="VD: Công ty TNHH ABC hoặc Nguyễn Văn A" />
                                    </Form.Item>
                                </div>

                                <div className="grid gap-x-4 sm:grid-cols-2">
                                    <Form.Item
                                        label="Số điện thoại liên hệ"
                                        name="contactPhone"
                                        rules={[
                                            { required: true, whitespace: true, message: "Vui lòng nhập số điện thoại" },
                                            { pattern: /^\+?[0-9][0-9\s().-]{7,19}$/, message: "Số điện thoại chưa đúng định dạng" }
                                        ]}
                                    >
                                        <Input inputMode="tel" maxLength={20} placeholder="VD: 0909 123 456" />
                                    </Form.Item>
                                    <Form.Item
                                        label="Email (không bắt buộc)"
                                        name="contactEmail"
                                        rules={[{ type: "email", message: "Email chưa đúng định dạng" }]}
                                    >
                                        <Input type="email" inputMode="email" maxLength={255} placeholder="email@donvi.vn" />
                                    </Form.Item>
                                </div>

                                <Form.Item label="Địa chỉ cá nhân / Doanh nghiệp (không bắt buộc)" name="donorAddress">
                                    <Input maxLength={500} placeholder="Số nhà, đường, phường/xã, TP. Cần Thơ..." />
                                </Form.Item>

                                <div className="grid gap-x-4 sm:grid-cols-2">
                                    <Form.Item
                                        label="Hình thức ủng hộ"
                                        name="pledgeType"
                                        rules={[{ required: true }]}
                                    >
                                        <Select
                                            options={[
                                                { value: "CASH", label: "Tiền mặt / Chuyển khoản" },
                                                { value: "IN_KIND", label: "Hiện vật (vật tư, quà tặng, nhu yếu phẩm...)" }
                                            ]}
                                        />
                                    </Form.Item>

                                    {pledgeType === "IN_KIND" ? (
                                        <Form.Item
                                            label="Mô tả hiện vật dự kiến ủng hộ"
                                            name="itemDescription"
                                            rules={[{ required: true, whitespace: true, message: "Vui lòng mô tả hiện vật ủng hộ" }]}
                                        >
                                            <Input.TextArea
                                                autoSize={{ minRows: 2, maxRows: 4 }}
                                                maxLength={2000}
                                                placeholder="VD: 100 phần quà nhu yếu phẩm, 200 bao xi măng..."
                                            />
                                        </Form.Item>
                                    ) : (
                                        <Form.Item
                                            label="Số tiền dự kiến ủng hộ (VNĐ)"
                                            name="pledgedAmount"
                                            rules={[
                                                { required: true, message: "Vui lòng nhập số tiền ủng hộ" },
                                                { type: "number", min: 1000, message: "Số tiền tối thiểu 1.000 đ" }
                                            ]}
                                        >
                                            <InputNumber<number>
                                                className="!w-full font-mono"
                                                style={{ width: "100%" }}
                                                inputMode="numeric"
                                                min={1000}
                                                step={100000}
                                                formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                                parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                                suffix="đ"
                                                placeholder="VD: 5,000,000"
                                            />
                                        </Form.Item>
                                    )}
                                </div>

                                <Form.Item label="Ghi chú (không bắt buộc)" name="donorNote">
                                    <Input.TextArea
                                        autoSize={{ minRows: 2, maxRows: 4 }}
                                        maxLength={2000}
                                        placeholder="Thời gian thuận tiện liên hệ, mong muốn trao tặng trực tiếp hoặc lời nhắn gửi đến địa phương..."
                                    />
                                </Form.Item>

                                <Form.Item
                                    name="consent"
                                    valuePropName="checked"
                                    rules={[
                                        {
                                            validator: (_, checked) =>
                                                checked
                                                    ? Promise.resolve()
                                                    : Promise.reject(new Error("Vui lòng đồng ý xác nhận thông tin liên hệ."))
                                        }
                                    ]}
                                >
                                    <Checkbox>
                                        <span className="text-xs leading-5 text-slate-700 sm:text-sm">
                                            Tôi xác nhận thông tin trên là chính xác và đồng ý để Ủy ban MTTQ Việt Nam TP. Cần Thơ liên hệ phối hợp tiếp nhận ủng hộ.
                                        </span>
                                    </Checkbox>
                                </Form.Item>

                                <Button
                                    type="primary"
                                    size="large"
                                    icon={<Send size={16} />}
                                    loading={submitting}
                                    disabled={targetMode === "program" ? programs.length === 0 : verifiedRequests.length === 0}
                                    onClick={() => void submitPledge()}
                                    className="!h-12 w-full !px-6 sm:w-auto"
                                >
                                    Gửi đăng ký ủng hộ
                                </Button>
                            </Form>
                        </div>
                    </section>

                    {/* Right Column: Official Poor Fund Bank & QR Info */}
                    <aside
                        className={`min-w-0 space-y-4 lg:sticky lg:top-24 ${
                            mobileSection === "form" ? "hidden lg:block" : "block"
                        }`}
                    >
                        <PoorFundTransferCard
                            fundAccount={overview?.fundAccount}
                            fundAccounts={overview?.fundAccounts}
                            variant="sidebar"
                        />
                    </aside>
                </div>
            </Spin>
        </PublicAssistanceLayout>
    );
}
