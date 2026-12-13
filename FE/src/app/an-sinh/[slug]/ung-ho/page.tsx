import PublicPledgePage from "@/components/social-assistance/PublicPledgePage";

export default async function Page({
    params
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    return <PublicPledgePage slug={slug} />;
}
