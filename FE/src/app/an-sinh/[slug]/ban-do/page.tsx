import PublicMapPage from "@/components/social-assistance/PublicMapPage";
import { App } from "antd";
import { Suspense } from "react";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    return (
        <App>
            <Suspense fallback={null}>
                <PublicMapPage slug={slug} />
            </Suspense>
        </App>
    );
}
