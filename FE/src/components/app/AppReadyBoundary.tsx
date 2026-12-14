'use client';

import type { ReactNode } from 'react';

type AppReadyBoundaryProps = {
    children: ReactNode;
};

/**
 * Renders children immediately so SSR HTML, FCP, and LCP discovery are never
 * blocked behind a full-screen loading gate while self-hosted swap fonts load.
 */
export default function AppReadyBoundary({ children }: AppReadyBoundaryProps) {
    return <>{children}</>;
}
