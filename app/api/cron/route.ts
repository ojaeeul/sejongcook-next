export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { runAutoAbsent } from '@/lib/autoAbsent';
import { checkAndAutoUpgradeHumanVersion } from '@/lib/humanVersionUpdater';

export async function GET() {
    try {
        // 1. Supabase keep-alive ping
        const { error } = await supabase.from('notice').select('id').limit(1);
        if (error) throw error;

        // 2. Daily automatic absent processing (runs at 22:00 KST / 13:00 UTC)
        const autoAbsent = await runAutoAbsent({ lookbackDays: 31 });

        // 3. Automatic safe @vladmandic/human upgrade check (every 4 months / 120 days)
        const humanAutoUpgrade = await checkAndAutoUpgradeHumanVersion(false);

        return NextResponse.json({
            status: 'ok',
            time: new Date().toISOString(),
            autoAbsent,
            humanAutoUpgrade: {
                checked: humanAutoUpgrade.checked,
                upgraded: humanAutoUpgrade.upgraded,
                currentVersion: humanAutoUpgrade.state.currentVersion,
                pendingMajorVersion: humanAutoUpgrade.state.pendingMajorVersion ?? null,
                reason: humanAutoUpgrade.reason,
            },
        });
    } catch (e: unknown) {
        console.error('Cron Error:', e);
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ status: 'error', error: message }, { status: 500 });
    }
}
