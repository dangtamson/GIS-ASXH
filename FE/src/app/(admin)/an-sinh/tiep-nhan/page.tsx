import RequestQueuePage from "@/components/social-assistance/RequestQueuePage";
import { Suspense } from "react";

export default function Page() {
    return (
        <Suspense fallback={null}>
            <RequestQueuePage />
        </Suspense>
    );
}
