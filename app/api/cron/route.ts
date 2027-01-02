export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { runAutoAbsent } from '@/lib/autoAbsent';
import { runAutoCompleteByExit } from '@/lib/autoCompleteByExit';
import { checkAndAutoUpgradeHumanVersion } from '@/lib/humanVersionUpdater';
import { runPrivacyRetentionDisposal } from '@/lib/privacyRetention';

export async function GET() {
    try {
        // 1. Supabase keep-alive ping
        const { error } = await supabase.from('notice').select('id').limit(1);
        if (error) throw error;

        // 2. Daily automatic absent processing (runs at 22:00 KST / 13:00 UTC)
        const autoAbsent = await runAutoAbsent({ lookbackDays: 31 });

        // 2.5. Auto-complete members whose 종료출석 (`]`) date has arrived (<= today KST)
        const autoCompleteByExit = await runAutoCompleteByExit();

        // 3. Automatic safe @vladmandic/human upgrade check (every 4 months / 120 days)
        const humanAutoUpgrade = await checkAndAutoUpgradeHumanVersion(false);

        // 4. Automatic legal privacy retention & disposal (0d face / 1y PII / 2y marketing / 3y dispute / 5y full purge)
        const privacyDisposal = await runPrivacyRetentionDisposal();

        return NextResponse.json({
            status: 'ok',
            time: new Date().toISOString(),
            autoAbsent,
            autoCompleteByExit,
            humanAutoUpgrade: {
                checked: humanAutoUpgrade.checked,
                upgraded: humanAutoUpgrade.upgraded,
                currentVersion: humanAutoUpgrade.state.currentVersion,
                pendingMajorVersion: humanAutoUpgrade.state.pendingMajorVersion ?? null,
                reason: humanAutoUpgrade.reason,
            },
            privacyDisposal,
        });
    } catch (e: unknown) {
        console.error('Cron Error:', e);
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ status: 'error', error: message }, { status: 500 });
    }
}
