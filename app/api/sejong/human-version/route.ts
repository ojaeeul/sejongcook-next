export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import {
    buildHumanAssetUrls,
    CHECK_INTERVAL_DAYS,
    getHumanVersionState,
    getNextCheckIso,
} from '@/lib/humanVersionUpdater';

export async function GET() {
    const state = await getHumanVersionState();
    const urls = buildHumanAssetUrls(state.currentVersion);
    return NextResponse.json({
        version: state.currentVersion,
        majorLine: state.majorLine,
        scriptUrl: urls.scriptUrl,
        modelBasePath: urls.modelBasePath,
        lastCheckedAt: state.lastCheckedAt,
        lastUpgradedAt: state.lastUpgradedAt,
        nextCheckAt: getNextCheckIso(state.lastCheckedAt),
        checkIntervalDays: CHECK_INTERVAL_DAYS,
        latestAvailableVersion: state.latestAvailableVersion,
        pendingMajorVersion: state.pendingMajorVersion ?? null,
    });
}
