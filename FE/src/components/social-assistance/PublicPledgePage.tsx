"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet, publicApiPost } from "@/lib/public-api";
import { createSocialAssistanceIdempotencyKey } from "@/lib/social-assistance-utils";
import type {
    PublicPortalOverviewResponse,
    SocialAssistancePledgeType,
    SocialAssistanceProgram
} from "@/types/social-assistance";
import { Alert, Button, Checkbox, Form, Input, InputNumber, Result, Select, Spin, Typography } from "antd";
import { ArrowLeft, HandHeart, Landmark, Send } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

type FormValues = {
    programId: string;
    donorType: "INDIVIDUAL" | "ORGANIZATION";
    donorName: string;
    donorAddress?: string;
    contactPhone: string;
    contactEmail?: string;
    pledgeType: SocialAssistancePledgeType;
    pledgedAmount?: number;
    itemDescription?: string;
    consent: true;
};

export default function PublicPledgePage({ slug }: { slug: string }) {
    const [form] = Form.useForm<FormValues>();
    const searchParams = useSearchParams();
    const initialProgramId = searchParams.get("programId") || undefined;
    const pledgeType = Form.useWatch("pledgeType", form);

    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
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
            publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug))
        ]).then(([programsRes, overviewRes]) => {
            if (!active) return;
            if (programsRes.status === "fulfilled") {
                const list = programsRes.value.items ?? [];
                setPrograms(list);
                if (initialProgramId && list.some((p) => p.id === initialProgramId)) {
                    form.setFieldValue("programId", initialProgramId);
                }
            }
            if (overviewRes.status === "fulfilled") {
                setOverview(overviewRes.value);
            }
            setLoadedSlug(slug);
        });
        return () => { active = false; };
    }, [form, initialProgramId, slug]);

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
            const response = await publicApiPost<{ pledgeId: string }>(
                endpoints.socialAssistance.publicPledge(slug),
                values,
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
                <section className="mx-auto max-w-2xl rounded-2xl border border-teal-200/80 bg-white p-6 shadow-sm sm:p-10">
                    <Result
                        status="success"
                        title="Đã tiếp nhận đăng ký ủng hộ"
                        subTitle="Cảm ơn tấm lòng của Quý đơn vị / cá nhân! Cán bộ Ủy ban MTTQ Việt Nam TP. Cần Thơ sẽ liên hệ xác nhận và phối hợp tiếp nhận trong thời gian sớm nhất."
                        extra={
                            <div className="space-y-4">
                                <div className="inline-flex flex-col items-center gap-1 rounded-xl border border-teal-200 bg-teal-50/70 px-5 py-3">
                                    <span className="text-xs font-medium text-teal-800">Mã tham chiếu đăng ký</span>
                                    <Typography.Text copyable className="break-all font-mono text-base font-bold text-teal-950">
                                        {pledgeReference}
                                    </Typography.Text>
                                </div>
                                <div className="flex flex-wrap justify-center gap-3">
                                    <Link href={`${basePath}/chuong-trinh`}>
                                        <Button icon={<ArrowLeft size={15} />}>Xem chương trình vận động</Button>
                                    </Link>
                                    <Button
                                        type="primary"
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
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,.9fr)]">
                    {/* Left Column: Dedicated Pledge Registration Form */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                        <div className="flex items-center gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 sm:px-6">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#c81e1e] text-white shadow-xs">
                                <HandHeart size={20} />
                            </span>
                            <div>
                                <h2 className="text-base font-bold text-slate-900">Biểu mẫu đăng ký ủng hộ trực tuyến</h2>
                                <p className="text-xs text-slate-500">
                                    Hỗ trợ đăng ký đóng góp tiền mặt hoặc hiện vật đồng hành cùng các chương trình đang vận động
                                </p>
                            </div>
                        </div>

                        <div className="p-5 sm:p-6">
                            {pledgeError ? (
                                <Alert type="error" showIcon message={pledgeError} className="!mb-5 !rounded-xl" />
                            ) : null}

                            <Form
                                form={form}
                                layout="vertical"
                                initialValues={{
                                    donorType: "ORGANIZATION",
                                    pledgeType: "CASH",
                                    programId: initialProgramId
                                }}
                                onValuesChange={handleValuesChange}
                            >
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

                                <div className="grid gap-4 sm:grid-cols-2">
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

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Form.Item
                                        label="Số điện thoại liên hệ"
                                        name="contactPhone"
                                        rules={[
                                            { required: true, whitespace: true, message: "Vui lòng nhập số điện thoại" },
                                            { pattern: /^\+?[0-9][0-9\s().-]{7,19}$/, message: "Số điện thoại chưa đúng định dạng" }
                                        ]}
                                    >
                                        <Input maxLength={20} placeholder="VD: 0909 123 456" />
                                    </Form.Item>
                                    <Form.Item
                                        label="Email (không bắt buộc)"
                                        name="contactEmail"
                                        rules={[{ type: "email", message: "Email chưa đúng định dạng" }]}
                                    >
                                        <Input maxLength={255} placeholder="email@donvi.vn" />
                                    </Form.Item>
                                </div>

                                <Form.Item label="Địa chỉ cá nhân / Doanh nghiệp (không bắt buộc)" name="donorAddress">
                                    <Input maxLength={500} placeholder="Số nhà, đường, phường/xã, TP. Cần Thơ..." />
                                </Form.Item>

                                <div className="grid gap-4 sm:grid-cols-2">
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
                                            <InputNumber
                                                className="w-full"
                                                min={1000}
                                                step={100000}
                                                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                                                addonAfter="đ"
                                                placeholder="VD: 5,000,000"
                                            />
                                        </Form.Item>
                                    )}
                                </div>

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
                                        Tôi xác nhận thông tin trên là chính xác và đồng ý để Ủy ban MTTQ Việt Nam TP. Cần Thơ liên hệ phối hợp tiếp nhận ủng hộ.
                                    </Checkbox>
                                </Form.Item>

                                <Button
                                    type="primary"
                                    size="large"
                                    icon={<Send size={16} />}
                                    loading={submitting}
                                    disabled={programs.length === 0}
                                    onClick={() => void submitPledge()}
                                    className="!h-11 !px-6"
                                >
                                    Gửi đăng ký ủng hộ
                                </Button>
                            </Form>
                        </div>
                    </section>

                    {/* Right Column: Official Poor Fund Bank & QR Info */}
                    <aside className="space-y-4 lg:sticky lg:top-24">
                        <section className="overflow-hidden rounded-2xl border border-teal-200/80 bg-white shadow-xs">
                            <div className="flex items-center gap-3 border-b border-teal-100 bg-teal-50/70 px-5 py-4">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f766e] text-white shadow-xs">
                                    <Landmark size={20} />
                                </span>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Quỹ &ldquo;Vì người nghèo&rdquo; TP. Cần Thơ</h3>
                                    <p className="text-xs text-slate-600">Tài khoản tiếp nhận chuyển khoản chính thức</p>
                                </div>
                            </div>

                            <div className="space-y-4 p-5">
                                <dl className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-sm">
                                    <div>
                                        <dt className="text-xs text-slate-500">Đơn vị thụ hưởng</dt>
                                        <dd className="mt-0.5 font-semibold text-slate-900">
                                            {overview?.fundAccount.accountName || "Quỹ Vì người nghèo TP. Cần Thơ"}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-slate-500">Ngân hàng / Kho bạc</dt>
                                        <dd className="mt-0.5 font-medium text-slate-800">
                                            {overview?.fundAccount.bankName || "Đang cập nhật"}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-slate-500">Số tài khoản</dt>
                                        <dd className="mt-0.5">
                                            <Typography.Text copyable strong className="font-mono text-base text-[#0f766e]">
                                                {overview?.fundAccount.accountNumber || "Đang cập nhật"}
                                            </Typography.Text>
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-slate-500">Nội dung chuyển khoản gợi ý</dt>
                                        <dd className="mt-0.5">
                                            <Typography.Text copyable className="text-slate-800">
                                                {overview?.fundAccount.transferNote || "Ung ho Quy Vi nguoi ngheo TP Can Tho"}
                                            </Typography.Text>
                                        </dd>
                                    </div>
                                </dl>

                                {overview?.fundAccount.qrImageUrl ? (
                                    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={overview.fundAccount.qrImageUrl}
                                            alt="Mã QR Quỹ Vì người nghèo TP. Cần Thơ"
                                            className="max-h-56 w-auto rounded-lg object-contain"
                                        />
                                        <span className="mt-2 text-xs text-slate-500">Quét mã QR bằng ứng dụng ngân hàng</span>
                                    </div>
                                ) : null}
                            </div>
                        </section>
                    </aside>
                </div>
            </Spin>
        </PublicAssistanceLayout>
    );
}
