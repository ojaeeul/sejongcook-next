
import Link from 'next/link';
import Image from 'next/image';

interface Schedule {
    label: string;
    period: string;
    time: string;
}

// Helper interface for style objects
export interface TextStyle {
    color?: string;
    fontSize?: number;
    fontWeight?: string;
}

export interface ScheduleBoxStyle {
    backgroundColor?: string;
    opacity?: number; // 0 (transparent) ~ 100 (opaque)
}

export interface ScheduleTextStyle {
    labelColor?: string;
    periodColor?: string;
    timeColor?: string;
}

export function hexToRgba(hex: string, alpha: number): string {
    const clean = (hex || '').replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
        return `rgba(255, 255, 255, ${alpha})`;
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface CourseRecruitContent {
    title: string;
    badgeText: string;
    subText: string;
    scheduleA: Schedule;
    scheduleB: Schedule;
    scheduleC?: Schedule;
    mainImage: string;
    subImage?: string;
    footerContact: string; // Left Text (Contact/Notice)
    textVisible?: boolean;
    scheduleScale?: number; // Added for center box scaling
    scheduleBoxStyle?: ScheduleBoxStyle;
    scheduleTextStyle?: ScheduleTextStyle;
    // Granular Style configurations
    titleStyle?: TextStyle;
    subTextStyle?: TextStyle;
    badgeStyle?: TextStyle;
    scheduleALabelStyle?: TextStyle;
    scheduleAPeriodStyle?: TextStyle;
    scheduleATimeStyle?: TextStyle;
    scheduleBLabelStyle?: TextStyle;
    scheduleBPeriodStyle?: TextStyle;
    scheduleBTimeStyle?: TextStyle;
    scheduleCLabelStyle?: TextStyle;
    scheduleCPeriodStyle?: TextStyle;
    scheduleCTimeStyle?: TextStyle;
    footerStyle?: TextStyle;
}

interface Props {
    content: CourseRecruitContent;
    onClose: (dontShowToday: boolean) => void;
    link?: string;
    hideControls?: boolean;
}

export default function CourseRecruitPopup({ content, onClose, link, hideControls = false }: Props) {
    const handleBackgroundClick = () => {
        onClose(false);
    };

    // Default to true if undefined. 
    // If False: Hide Title, SubText, Badge, Schedule Box, and Footer Contact Text.
    const showText = content.textVisible !== false;

    // Helper to generate style object safely
    const getStyle = (style?: TextStyle, defaultColor?: string, defaultSize?: number, defaultWeight?: string, fontFamily?: string) => ({
        color: style?.color || defaultColor,
        fontSize: style?.fontSize ? `${style.fontSize}px` : (defaultSize ? `${defaultSize}px` : undefined),
        fontWeight: style?.fontWeight || defaultWeight,
        fontFamily: fontFamily || '"Jua", sans-serif'
    });

    const scale = content.scheduleScale || 1;
    const boxOpacity = content.scheduleBoxStyle?.opacity ?? 10;
    const boxColor = content.scheduleBoxStyle?.backgroundColor || '#ffffff';
    const isTransparentBox = boxOpacity === 0;
    const boxBackgroundStyle: React.CSSProperties = {
        backgroundColor: isTransparentBox ? 'transparent' : hexToRgba(boxColor, boxOpacity / 100),
        borderColor: isTransparentBox ? 'transparent' : 'rgba(255, 255, 255, 0.2)',
        backdropFilter: isTransparentBox ? 'none' : 'blur(12px)',
        boxShadow: isTransparentBox ? 'none' : undefined,
        transform: `scale(${scale})`,
        transformOrigin: 'top center',
        marginBottom: `${(scale - 1) * 50 + 4}px`
    };
    const labelColorFallbackA = content.scheduleTextStyle?.labelColor || '#eff6ff';
    const labelColorFallbackB = content.scheduleTextStyle?.labelColor || '#faf5ff';
    const periodColorFallback = content.scheduleTextStyle?.periodColor || 'white';
    const timeColorFallback = content.scheduleTextStyle?.timeColor || '#fde047';

    return (
        <div
            className="w-full h-full relative flex flex-col font-sans select-none overflow-hidden bg-black text-white shadow-2xl group"
            onClick={handleBackgroundClick}
        >
            {/* Link Wrapper */}
            {/* {link && <Link href={link} className="absolute inset-0 z-10" />} */}

            {/* Background Layer */}
            <div className="absolute inset-0 z-0">
                <Image
                    src={content.mainImage}
                    alt="Background"
                    fill
                    className="object-cover transition-transform duration-[2s] group-hover:scale-110"
                    priority
                />
                {/* Cinematic Gradient: Only show if text is visible to improve readability */}
                {showText && <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 via-30% to-transparent"></div>}
            </div>

            {/* Badge (floating top left) */}
            {showText && (
                <div className="absolute top-5 left-5 z-20">
                    <div
                        className="bg-white/90 backdrop-blur text-black px-2.5 py-1 rounded-sm shadow-xl uppercase border-l-4 border-yellow-500"
                        style={getStyle(content.badgeStyle, 'black', 10, '900', 'sans-serif')}
                    >
                        {content.badgeText}
                    </div>
                </div>
            )}

            {/* Content Layer: Bottom Banner Style */}
            {showText && (
                <div className="absolute inset-0 z-20 flex flex-col justify-center items-center px-6 text-center pointer-events-none">
                    <div className="pointer-events-auto w-full flex flex-col items-center">

                        {/* Title Section (Hero Text) */}
                        <div className="mb-4">
                            <p
                                className="mb-1 uppercase drop-shadow-md tracking-widest"
                                style={getStyle(content.subTextStyle, '#facc15', 14, '700', 'sans-serif')}
                            >
                                {content.subText}
                            </p>
                            <h2
                                className="leading-none drop-shadow-xl whitespace-nowrap"
                                style={getStyle(content.titleStyle, 'white', 36, '900')}
                            >
                                {content.title}
                            </h2>
                        </div>

                        {/* Unified Schedule Banner - Compact & Centered */}
                        {(() => {
                            const hasScheduleA = Boolean(
                                content.scheduleA &&
                                (content.scheduleA.label?.trim() ||
                                    content.scheduleA.period?.trim() ||
                                    content.scheduleA.time?.trim())
                            );
                            const hasScheduleB = Boolean(
                                content.scheduleB &&
                                (content.scheduleB.label?.trim() ||
                                    content.scheduleB.period?.trim() ||
                                    content.scheduleB.time?.trim())
                            );
                            if (!hasScheduleA && !hasScheduleB) return null;

                            const scheduleItems = [
                                hasScheduleA
                                    ? {
                                        key: 'A',
                                        data: content.scheduleA,
                                        pillClass: 'bg-blue-500/80 px-2 py-0.5 rounded-full mb-0.5',
                                        labelStyle: content.scheduleALabelStyle,
                                        labelFallback: labelColorFallbackA,
                                        periodStyle: content.scheduleAPeriodStyle,
                                        timeStyle: content.scheduleATimeStyle,
                                    }
                                    : null,
                                hasScheduleB
                                    ? {
                                        key: 'B',
                                        data: content.scheduleB,
                                        pillClass: 'bg-purple-500/80 px-2 py-0.5 rounded-full mb-0.5',
                                        labelStyle: content.scheduleBLabelStyle,
                                        labelFallback: labelColorFallbackB,
                                        periodStyle: content.scheduleBPeriodStyle,
                                        timeStyle: content.scheduleBTimeStyle,
                                    }
                                    : null,
                            ].filter((item): item is NonNullable<typeof item> => item !== null);

                            const isSingle = scheduleItems.length === 1;

                            return (
                                <div
                                    className={`rounded-xl border mx-auto w-full max-w-[380px] mb-2 ${isSingle ? 'py-5 px-5' : 'py-3.5 px-2'}`}
                                    style={boxBackgroundStyle}
                                >
                                    <div className={`flex ${isSingle ? 'justify-center' : 'divide-x divide-white/20'}`}>
                                        {scheduleItems.map((col) => (
                                            <div
                                                key={col.key}
                                                className={`flex-1 ${isSingle ? 'px-4' : 'px-1.5'} flex flex-col justify-center items-center`}
                                            >
                                                {col.data.label?.trim() && (
                                                    <span
                                                        className={isSingle ? 'bg-blue-500/85 px-4 py-1 rounded-full mb-2 shadow-sm' : col.pillClass}
                                                        style={getStyle(
                                                            col.labelStyle,
                                                            col.labelFallback,
                                                            isSingle ? 14 : 12,
                                                            '700',
                                                            'sans-serif'
                                                        )}
                                                    >
                                                        {col.data.label}
                                                    </span>
                                                )}
                                                {col.data.period?.trim() && (
                                                    <div
                                                        className={`leading-tight ${isSingle ? 'mb-1.5' : 'mb-1'}`}
                                                        style={getStyle(
                                                            col.periodStyle,
                                                            periodColorFallback,
                                                            isSingle ? 24 : 17,
                                                            isSingle ? '800' : '700'
                                                        )}
                                                    >
                                                        {col.data.period}
                                                    </div>
                                                )}
                                                {col.data.time?.trim() && (
                                                    <div
                                                        className="tracking-wide drop-shadow-sm whitespace-nowrap"
                                                        style={getStyle(
                                                            col.timeStyle,
                                                            timeColorFallback,
                                                            isSingle ? 17 : 14,
                                                            '800',
                                                            'sans-serif'
                                                        )}
                                                    >
                                                        {col.data.time}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* Footer Control Bar (Distinct Bottom Bar) */}
            {(!hideControls || (showText && content.footerContact)) && (
                <div className="absolute bottom-0 w-full z-50 h-10 px-3 flex justify-between items-center bg-black/60 backdrop-blur-sm border-t border-white/10">
                    {!hideControls ? (
                        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors group/check print:hidden">
                            <input
                                type="checkbox"
                                onClick={(e) => {
                                    e.stopPropagation(); // Click checkbox only
                                }}
                                onChange={(e) => {
                                    if (e.target.checked) {
                                        onClose(true);
                                    }
                                }}
                                className="rounded bg-white/20 border-white/40 text-yellow-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
                            />
                            <span className="text-[11px] text-gray-300 font-medium group-hover/check:text-white pt-0.5">오늘 하루 안보기</span>
                        </label>
                    ) : <div className="print:hidden" />}

                    {/* Footer Contact Text - Hidden if showText is false or empty */}
                    {showText && content.footerContact && (
                        <div
                            className="mx-auto text-center truncate px-2"
                            style={getStyle(content.footerStyle, '#d1d5db', 11, '400', 'sans-serif')}
                        >
                            {content.footerContact}
                        </div>
                    )}

                    {!hideControls ? (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onClose(false);
                            }}
                            className="text-[11px] text-gray-300 hover:text-white font-bold px-2 py-1 transition-all hover:bg-white/10 rounded print:hidden"
                        >
                            CLOSE X
                        </button>
                    ) : <div className="print:hidden" />}
                </div>
            )}
        </div>
    );
}
