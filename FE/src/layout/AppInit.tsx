'use client'

import { useEffect } from "react"
import { useSystemConfigStore } from "@/context/systemConfigStore";
import { isAuthenticated } from "@/lib/auth";


export function AppInit() {
    const fetchConfig = useSystemConfigStore(s => s.fetchConfig)

    useEffect(() => {
        if (!isAuthenticated()) return;
        void fetchConfig();
    }, [fetchConfig])

    return null
}