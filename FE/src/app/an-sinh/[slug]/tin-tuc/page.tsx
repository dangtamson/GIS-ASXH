import PublicNewsListPage from "@/components/social-assistance/PublicNewsListPage";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return <PublicNewsListPage slug={slug} />;
}
