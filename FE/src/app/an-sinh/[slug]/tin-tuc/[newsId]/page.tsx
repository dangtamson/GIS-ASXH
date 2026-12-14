import PublicNewsDetailPage from "@/components/social-assistance/PublicNewsDetailPage";

export default async function Page({
    params
}: {
    params: Promise<{ slug: string; newsId: string }>;
}) {
    const { slug, newsId } = await params;
    return <PublicNewsDetailPage slug={slug} newsId={newsId} />;
}
