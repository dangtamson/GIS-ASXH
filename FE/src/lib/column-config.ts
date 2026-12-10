export type ColumnConfig = {
    key: string;
    label: string;
    format?: (value: unknown) => string;
    maxWidth?: string;
};

export type SelectOption = {
    value: string;
    label: string;
};

export type OptionSourceConfig =
    | {
        source: "category-items";
        categoryCodes: string[];
        categoryHints?: string[];
    }
    | {
        source: "endpoint";
        endpoint: string;
        valueKey?: string;
        labelKeys?: string[];
    };

export type FormFieldConfig = {
    key: string;
    label: string;
    type?: "text" | "textarea" | "number" | "date" | "datetime-local" | "select";
    valueType?: "string" | "number" | "boolean";
    placeholder?: string;
    required?: boolean;
    options?: SelectOption[];
    optionSource?: OptionSourceConfig;
};

export type FilterFieldConfig = {
    key: string;
    label: string;
    type?: "text" | "date" | "date-from" | "date-to" | "select";
    placeholder?: string;
    options?: SelectOption[];
    optionSource?: OptionSourceConfig;
    targetKey?: string;
};

export type DetailSectionConfig = {
    title: string;
    fields: ColumnConfig[];
};

export const documentColumns: ColumnConfig[] = [
    { key: "documentNumber", label: "Số ký hiệu" },
    { key: "summary", label: "Trích yếu" },
    { key: "issuingOrgName", label: "Cơ quan ban hành" },
    // { key: "createdBy", label: "Đơn vị tạo" },
    { key: "issuedDate", label: "Ngày ban hành" },
    { key: "documentTypeName", label: "Loại văn bản" },
    { key: "fieldName", label: "Lĩnh vực" },
    { key: "createdAt", label: "Ngày tạo" },
];

export const documentFilterFields: FilterFieldConfig[] = [
    { key: "documentNumber", label: "Số ký hiệu", type: "text", placeholder: "Nhập số ký hiệu" },
    { key: "summary", label: "Trích yếu", type: "text", placeholder: "Nhập trích yếu" },
    { key: "issuingOrgId", label: "Cơ quan ban hành", type: "select", optionSource: { source: "endpoint", endpoint: "/admin/organizations", labelKeys: ["name", "code"] } },
    { key: "issuedDate", targetKey: "issuedDate", label: "Ngày ban hành", type: "date" },
    // { key: "statusId", label: "Trạng thái", type: "select", optionSource: { source: "category-items", categoryCodes: ["DOC_STATUS", "TASK_STATUS", "STATUS"], categoryHints: ["status", "trạng thái", "document status"] } },
    { key: "documentTypeId", label: "Loại văn bản", type: "select", optionSource: { source: "category-items", categoryCodes: ["DOC_TYPE", "DOCUMENT_TYPE"], categoryHints: ["document type", "loại văn bản"] } },
    { key: "fieldId", label: "Lĩnh vực", type: "select", optionSource: { source: "category-items", categoryCodes: ["FIELD", "TASK_FIELD"], categoryHints: ["field", "lĩnh vực"] } },

];

export const documentFormFields: FormFieldConfig[] = [
    { key: "documentNumber", label: "Số ký hiệu", required: true, placeholder: "VD: 91/KH-UBND" },
    { key: "title", label: "Tiêu đề", required: true, placeholder: "Nhập tiêu đề văn bản" },
    { key: "summary", label: "Trích yếu", type: "textarea", required: true, placeholder: "Nhập trích yếu" },
    { key: "issuingOrgId", label: "Cơ quan ban hành", type: "select", optionSource: { source: "endpoint", endpoint: "/admin/organizations", labelKeys: ["name", "code"] } },
    { key: "documentTypeId", label: "Loại văn bản", type: "select", optionSource: { source: "category-items", categoryCodes: ["DOC_TYPE", "DOCUMENT_TYPE"], categoryHints: ["document type", "loại văn bản"] } },
    { key: "fieldId", label: "Lĩnh vực", type: "select", optionSource: { source: "category-items", categoryCodes: ["FIELD", "TASK_FIELD"], categoryHints: ["field", "lĩnh vực"] } },
    { key: "issuedDate", label: "Ngày ban hành", type: "date" },
    { key: "effectiveDate", label: "Ngày hiệu lực", type: "date" },
    // { key: "statusId", label: "Trạng thái", type: "select", optionSource: { source: "category-items", categoryCodes: ["DOC_STATUS", "TASK_STATUS", "STATUS"], categoryHints: ["status", "document status", "trạng thái"] } },
];

export const documentDetailFields: ColumnConfig[] = [
    { key: "documentNumber", label: "Số ký hiệu" },
    { key: "title", label: "Tiêu đề" },
    { key: "summary", label: "Trích yếu" },
    { key: "issuingOrgId", label: "Cơ quan ban hành" },
    { key: "documentTypeId", label: "Loại văn bản" },
    { key: "issuedDate", label: "Ngày ban hành" },
    { key: "effectiveDate", label: "Ngày hiệu lực" },
    { key: "statusId", label: "Trạng thái" },
    { key: "createdAt", label: "Ngày tạo" },
];

export const documentDetailSections: DetailSectionConfig[] = [
    {
        title: "Thông tin văn bản",
        fields: [
            { key: "documentNumber", label: "Số ký hiệu" },
            { key: "title", label: "Tiêu đề" },
            { key: "summary", label: "Trích yếu" },
            { key: "documentTypeId", label: "Loại văn bản" },
            { key: "fieldId", label: "Lĩnh vực" },
            { key: "issuingOrgId", label: "Cơ quan ban hành" },
            { key: "issuedDate", label: "Ngày ban hành" },
            { key: "effectiveDate", label: "Ngày hiệu lực" },
            { key: "statusId", label: "Trạng thái" },
        ],
    },
];

export function formatValue(value: unknown): string {
    if (value === null || value === undefined) {
        return "-";
    }

    if (typeof value === "boolean") {
        return value ? "Có" : "Không";
    }

    if (typeof value === "string") {
        // Format date
        if (value.match(/^\d{4}-\d{2}-\d{2}/)) {
            try {
                const date = new Date(value);
                return date.toLocaleDateString("vi-VN");
            } catch {
                return value;
            }
        }
        // Format UUID - show first 8 chars
        if (value.match(/^[0-9a-f]{8}-[0-9a-f]{4}-/i)) {
            return value.substring(0, 8);
        }
        return value.length > 40 ? value.substring(0, 40) + "..." : value;
    }

    if (typeof value === "number") {
        return String(value);
    }

    if (typeof value === "object") {
        return JSON.stringify(value).substring(0, 40) + "...";
    }

    return String(value);
}
