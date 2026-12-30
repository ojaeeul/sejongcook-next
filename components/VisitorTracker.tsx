'use client';

import { useEffect, useRef } from 'react';
import { detectAndStoreLeadSource } from '@/lib/leadSource';

export default function VisitorTracker() {
    const hasTracked = useRef(false);

    useEffect(() => {
        detectAndStoreLeadSource();

        // Run only once per session/mount
        if (hasTracked.current) return;

        const trackVisit = async () => {
            // Check session storage so we don't count navigating across pages
            if (sessionStorage.getItem('hasVisited')) return;

            try {
                const res = await fetch('/api/visitors', { method: 'POST', cache: 'no-store' });
                if (res.ok) {
                    sessionStorage.setItem('hasVisited', 'true');
                    hasTracked.current = true;
                }
            } catch (error) {
                console.error('Failed to track visitor:', error);
            }
        };

        trackVisit();
    }, []);

    return null; // This component doesn't render anything
}
