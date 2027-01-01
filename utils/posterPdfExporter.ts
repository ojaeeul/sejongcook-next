import { CourseRecruitContent, hexToRgba } from '@/components/templates/CourseRecruitPopup';

export type PosterPaperSize = 'A4' | 'A3';
export type PosterDpi = 300 | 600;

export interface ExportablePopup {
    id: number;
    title: string;
    type?: 'image' | 'template';
    templateId?: string;
    imageUrl?: string;
    content?: CourseRecruitContent;
    size: { width: number; height: number };
}

interface TextSegment {
    text: string;
    color?: string;
    fontSize?: number;
}

const PAPER_MM: Record<PosterPaperSize, { mmW: number; mmH: number }> = {
    A4: { mmW: 210, mmH: 297 },
    A3: { mmW: 297, mmH: 420 },
};

function getPixelDimensions(paperSize: PosterPaperSize, dpi: number): { pxW: number; pxH: number } {
    const { mmW, mmH } = PAPER_MM[paperSize];
    return {
        pxW: Math.round((mmW / 25.4) * dpi),
        pxH: Math.round((mmH / 25.4) * dpi),
    };
}

function ensureJsPdfLoaded(): Promise<void> {
    if (typeof window === 'undefined') return Promise.reject(new Error('Browser only'));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).jspdf?.jsPDF) return Promise.resolve();

    return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-jspdf-cdn="true"]') as HTMLScriptElement | null;
        if (existing) {
            existing.addEventListener('load', () => resolve());
            existing.addEventListener('error', () => reject(new Error('Failed to load jsPDF')));
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        script.setAttribute('data-jspdf-cdn', 'true');
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load jsPDF'));
        document.head.appendChild(script);
    });
}

async function loadImageForCanvas(src: string): Promise<HTMLImageElement> {
    if (!src) throw new Error('이미지가 없습니다.');
    const loadDirect = (url: string, useCors: boolean) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            if (useCors) img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`이미지 로드 실패: ${url}`));
            img.src = url;
        });

    try {
        return await loadDirect(src, true);
    } catch {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`이미지 다운로드 실패: ${res.status}`);
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        try {
            return await loadDirect(objUrl, false);
        } finally {
            setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        }
    }
}

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function drawImageCover(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number
) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = dw / dh;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (imgRatio > boxRatio) {
        sw = img.naturalHeight * boxRatio;
        sx = (img.naturalWidth - sw) / 2;
    } else {
        sh = img.naturalWidth / boxRatio;
        sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawImageContain(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number
) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = dw / dh;
    let w = dw;
    let h = dh;
    let x = dx;
    let y = dy;

    if (imgRatio > boxRatio) {
        h = dw / imgRatio;
        y = dy + (dh - h) / 2;
    } else {
        w = dh * imgRatio;
        x = dx + (dw - w) / 2;
    }
    ctx.drawImage(img, x, y, w, h);
}

function parseRichLines(rawHtml: string): TextSegment[][] {
    if (!rawHtml) return [];
    const lines = rawHtml.split(/<br\s*\/?>|\n/gi);
    return lines.map((line) => {
        const segments: TextSegment[] = [];
        const spanRegex = /<span[^>]*style=["']([^"']*)["'][^>]*>([\s\S]*?)<\/span>/gi;
        let lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = spanRegex.exec(line)) !== null) {
            if (match.index > lastIndex) {
                const plain = line.slice(lastIndex, match.index).replace(/<[^>]+>/g, '');
                if (plain) segments.push({ text: plain });
            }
            const styleStr = match[1];
            const innerText = match[2].replace(/<[^>]+>/g, '');
            const colorMatch = styleStr.match(/color\s*:\s*([^;]+)/i);
            const sizeMatch = styleStr.match(/font-size\s*:\s*([\d.]+)px/i);
            segments.push({
                text: innerText,
                color: colorMatch ? colorMatch[1].trim() : undefined,
                fontSize: sizeMatch ? parseFloat(sizeMatch[1]) : undefined,
            });
            lastIndex = spanRegex.lastIndex;
        }
        if (lastIndex < line.length) {
            const plain = line.slice(lastIndex).replace(/<[^>]+>/g, '');
            if (plain) segments.push({ text: plain });
        }
        return segments;
    });
}

function wrapSegments(
    ctx: CanvasRenderingContext2D,
    segments: TextSegment[],
    maxWidth: number,
    defaultFontSize: number,
    fontWeight: string,
    fontFamily: string
): { segments: TextSegment[]; lineHeight: number }[] {
    const outLines: { segments: TextSegment[]; lineHeight: number }[] = [];
    let currentLine: TextSegment[] = [];
    let currentWidth = 0;
    let maxLineSize = defaultFontSize;

    const flushLine = () => {
        if (currentLine.length > 0) {
            outLines.push({ segments: currentLine, lineHeight: maxLineSize * 1.28 });
            currentLine = [];
            currentWidth = 0;
            maxLineSize = defaultFontSize;
        }
    };

    for (const seg of segments) {
        const size = seg.fontSize || defaultFontSize;
        ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
        let buffer = '';
        for (const ch of seg.text) {
            const testWidth = ctx.measureText(buffer + ch).width;
            if (currentWidth + testWidth > maxWidth && (buffer.length > 0 || currentLine.length > 0)) {
                if (buffer) {
                    currentLine.push({ ...seg, text: buffer });
                    maxLineSize = Math.max(maxLineSize, size);
                }
                flushLine();
                buffer = ch === ' ' ? '' : ch;
                currentWidth = 0;
            } else {
                buffer += ch;
            }
        }
        if (buffer) {
            currentLine.push({ ...seg, text: buffer });
            currentWidth += ctx.measureText(buffer).width;
            maxLineSize = Math.max(maxLineSize, size);
        }
    }
    flushLine();
    return outLines;
}

export async function renderPosterCanvas(
    popup: ExportablePopup,
    paperSize: PosterPaperSize = 'A4',
    imageFit: 'cover' | 'contain' = 'cover',
    dpi: PosterDpi = 600
): Promise<{ canvas: HTMLCanvasElement; actualDpi: number }> {
    if (document.fonts?.ready) {
        await document.fonts.ready;
    }

    const candidateDpis = dpi === 600 ? [600, 450, 300] : [300];
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let actualDpi: number = dpi;
    let pxW = 0;
    let pxH = 0;

    for (const d of candidateDpis) {
        const dims = getPixelDimensions(paperSize, d);
        const testCanvas = document.createElement('canvas');
        testCanvas.width = dims.pxW;
        testCanvas.height = dims.pxH;
        const testCtx = testCanvas.getContext('2d');
        if (testCtx) {
            canvas = testCanvas;
            ctx = testCtx;
            actualDpi = d;
            pxW = dims.pxW;
            pxH = dims.pxH;
            break;
        }
    }

    if (!canvas || !ctx) {
        throw new Error('고해상도 Canvas 생성에 실패했습니다.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fill crisp white page background edge-to-edge (0mm bleed)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pxW, pxH);

    if (popup.type !== 'template' || !popup.content) {
        if (!popup.imageUrl) throw new Error('저장할 팝업 이미지가 없습니다.');
        const img = await loadImageForCanvas(popup.imageUrl);
        if (imageFit === 'cover') {
            drawImageCover(ctx, img, 0, 0, pxW, pxH);
        } else {
            drawImageContain(ctx, img, 0, 0, pxW, pxH);
        }
    } else {
        const content = popup.content;
        const baseW = popup.size?.width || 500;
        const baseH = popup.size?.height || 707;
        const scaleX = pxW / baseW;
        const scaleY = pxH / baseH;

        ctx.save();
        ctx.scale(scaleX, scaleY);

        const bgImg = content.mainImage ? await loadImageForCanvas(content.mainImage) : null;
        if (bgImg) {
            drawImageCover(ctx, bgImg, 0, 0, baseW, baseH);
        }

        const showText = content.textVisible !== false;
        const sansFont = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        const serifFont = '"Nanum Myeongjo", "AppleMyungjo", "Batang", serif';
        const juaFont = '"Jua", "Pretendard", "Noto Sans KR", sans-serif';

        if (popup.templateId === 'course_recruit_v2') {
            if (showText) {
                const pad = 24;
                let cursorY = pad;

                // 1. Badge pill
                if (content.badgeText) {
                    const badgeSize = content.badgeStyle?.fontSize || 13;
                    const badgeWeight = content.badgeStyle?.fontWeight || '600';
                    ctx.font = `${badgeWeight} ${badgeSize}px ${sansFont}`;
                    const textW = ctx.measureText(content.badgeText).width;
                    const pillW = textW + 32;
                    const pillH = badgeSize + 16;

                    ctx.save();
                    ctx.shadowColor = 'rgba(0,0,0,0.18)';
                    ctx.shadowBlur = 8;
                    ctx.shadowOffsetY = 3;
                    drawRoundedRectPath(ctx, pad, cursorY, pillW, pillH, pillH / 2);
                    ctx.fillStyle = '#384358';
                    ctx.fill();
                    ctx.restore();

                    ctx.fillStyle = content.badgeStyle?.color || '#ffffff';
                    ctx.textBaseline = 'middle';
                    ctx.textAlign = 'left';
                    ctx.fillText(content.badgeText, pad + 16, cursorY + pillH / 2 + 0.5);

                    cursorY += pillH + 16;
                }

                // 2. Title & SubText
                cursorY += 12;
                const titleLines = (content.title || '').split('\n');
                const titleSize = 34;
                const titleWeight = content.titleStyle?.fontWeight || '800';
                ctx.font = `${titleWeight} ${titleSize}px ${serifFont}`;
                ctx.fillStyle = content.titleStyle?.color || '#1e293b';
                ctx.textBaseline = 'top';
                ctx.textAlign = 'left';
                for (const line of titleLines) {
                    ctx.fillText(line, pad, cursorY);
                    cursorY += titleSize * 1.32;
                }

                cursorY += 4;
                const subLines = (content.subText || '').split('\n');
                const subSize = 15;
                const subWeight = content.subTextStyle?.fontWeight || '500';
                ctx.font = `${subWeight} ${subSize}px ${sansFont}`;
                ctx.fillStyle = content.subTextStyle?.color || '#475569';
                for (const line of subLines) {
                    ctx.fillText(line, pad, cursorY);
                    cursorY += subSize * 1.4;
                }

                // 3. Center Schedule Box
                const schedules = [
                    { item: content.scheduleA, labelStyle: content.scheduleALabelStyle, periodStyle: content.scheduleAPeriodStyle, timeStyle: content.scheduleATimeStyle },
                    { item: content.scheduleB, labelStyle: content.scheduleBLabelStyle, periodStyle: content.scheduleBPeriodStyle, timeStyle: content.scheduleBTimeStyle },
                    { item: content.scheduleC, labelStyle: content.scheduleCLabelStyle, periodStyle: content.scheduleCPeriodStyle, timeStyle: content.scheduleCTimeStyle },
                ].filter((s) => s.item && (s.item.label || s.item.period));

                if (schedules.length > 0) {
                    const boxW = baseW - 48;
                    const boxPadX = 20;
                    const boxPadY = 20;
                    const labelColW = 84;
                    const colGap = 16;
                    const contentMaxW = boxW - boxPadX * 2 - labelColW - colGap * 2 - 1;
                    const scale = content.scheduleScale || 1;

                    const labelColorFallback = content.scheduleTextStyle?.labelColor || '#0369a1';
                    const periodColorFallback = content.scheduleTextStyle?.periodColor || '#111827';
                    const timeColorFallback = content.scheduleTextStyle?.timeColor || '#374151';

                    const measuredRows = schedules.map((s) => {
                        const periodRawLines = parseRichLines(s.item!.period || '');
                        const periodWrapped = periodRawLines.flatMap((segs) =>
                            wrapSegments(ctx!, segs, contentMaxW, 17, s.periodStyle?.fontWeight || '800', sansFont)
                        );
                        const timeRawLines = s.item!.time ? parseRichLines(s.item!.time) : [];
                        const timeWrapped = timeRawLines.flatMap((segs) =>
                            wrapSegments(ctx!, segs, contentMaxW, 15, s.timeStyle?.fontWeight || '600', sansFont)
                        );
                        const textHeight =
                            periodWrapped.reduce((acc, l) => acc + l.lineHeight, 0) +
                            (timeWrapped.length > 0 ? 4 + timeWrapped.reduce((acc, l) => acc + l.lineHeight, 0) : 0);
                        const rowHeight = Math.max(24, textHeight);
                        return { ...s, periodWrapped, timeWrapped, rowHeight };
                    });

                    const rowGap = 16;
                    const boxH = boxPadY * 2 + measuredRows.reduce((acc, r) => acc + r.rowHeight, 0) + rowGap * (measuredRows.length - 1);
                    const boxX = (baseW - boxW) / 2;
                    const boxY = (baseH - boxH) / 2;

                    ctx.save();
                    ctx.translate(baseW / 2, baseH / 2);
                    ctx.scale(scale, scale);
                    ctx.translate(-baseW / 2, -baseH / 2);

                    const boxOpacity = content.scheduleBoxStyle?.opacity ?? 40;
                    const boxColor = content.scheduleBoxStyle?.backgroundColor || '#ffffff';
                    const isTransparent = boxOpacity === 0;

                    if (!isTransparent) {
                        ctx.save();
                        ctx.shadowColor = 'rgba(0,0,0,0.14)';
                        ctx.shadowBlur = 18;
                        ctx.shadowOffsetY = 6;
                        drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 12);
                        ctx.fillStyle = hexToRgba(boxColor, boxOpacity / 100);
                        ctx.fill();
                        ctx.restore();

                        if (bgImg) {
                            ctx.save();
                            drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 12);
                            ctx.clip();
                            ctx.filter = 'blur(8px)';
                            drawImageCover(ctx, bgImg, 0, 0, baseW, baseH);
                            ctx.filter = 'none';
                            ctx.fillStyle = hexToRgba(boxColor, boxOpacity / 100);
                            ctx.fillRect(boxX, boxY, boxW, boxH);
                            ctx.restore();
                        }

                        ctx.save();
                        drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 12);
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                        ctx.lineWidth = 1;
                        ctx.stroke();
                        ctx.restore();
                    }

                    let rowY = boxY + boxPadY;
                    for (const row of measuredRows) {
                        const lColor = row.labelStyle?.color || labelColorFallback;
                        const pColor = row.periodStyle?.color || periodColorFallback;
                        const tColor = row.timeStyle?.color || timeColorFallback;

                        ctx.font = `${row.labelStyle?.fontWeight || '800'} 16px ${sansFont}`;
                        ctx.fillStyle = lColor;
                        ctx.textAlign = 'right';
                        ctx.textBaseline = 'top';
                        ctx.fillText(row.item!.label || '', boxX + boxPadX + labelColW, rowY + 2);

                        ctx.save();
                        ctx.fillStyle = pColor;
                        ctx.globalAlpha = 0.25;
                        ctx.fillRect(boxX + boxPadX + labelColW + colGap, rowY + 2, 1, row.rowHeight - 4);
                        ctx.restore();

                        const contentX = boxX + boxPadX + labelColW + colGap * 2 + 1;
                        let lineY = rowY;

                        for (const pLine of row.periodWrapped) {
                            let segX = contentX;
                            for (const seg of pLine.segments) {
                                const sz = seg.fontSize || 17;
                                ctx.font = `${row.periodStyle?.fontWeight || '800'} ${sz}px ${sansFont}`;
                                ctx.fillStyle = seg.color || pColor;
                                ctx.textAlign = 'left';
                                ctx.textBaseline = 'top';
                                ctx.fillText(seg.text, segX, lineY);
                                segX += ctx.measureText(seg.text).width;
                            }
                            lineY += pLine.lineHeight;
                        }

                        if (row.timeWrapped.length > 0) {
                            lineY += 4;
                            for (const tLine of row.timeWrapped) {
                                let segX = contentX;
                                for (const seg of tLine.segments) {
                                    const sz = seg.fontSize || 15;
                                    ctx.font = `${row.timeStyle?.fontWeight || '600'} ${sz}px ${sansFont}`;
                                    ctx.fillStyle = seg.color || tColor;
                                    ctx.textAlign = 'left';
                                    ctx.textBaseline = 'top';
                                    ctx.fillText(seg.text, segX, lineY);
                                    segX += ctx.measureText(seg.text).width;
                                }
                                lineY += tLine.lineHeight;
                            }
                        }

                        rowY += row.rowHeight + rowGap;
                    }

                    ctx.restore();
                }
            }

            // 4. Clean Poster Footer Bar (NO 하루 안보기 / 닫기 X)
            const footerH = 52;
            const footerY = baseH - footerH;
            ctx.fillStyle = '#25282f';
            ctx.fillRect(0, footerY, baseW, footerH);

            if (showText) {
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(baseW * 0.56, footerY);
                ctx.lineTo(baseW, footerY);
                ctx.lineTo(baseW, baseH);
                ctx.lineTo(baseW * 0.52, baseH);
                ctx.closePath();
                ctx.fillStyle = '#1b1e24';
                ctx.fill();
                ctx.restore();

                const logoX = 24;
                const logoY = footerY + footerH / 2;
                ctx.beginPath();
                ctx.arc(logoX + 12, logoY, 12, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();

                ctx.font = `900 10px ${sansFont}`;
                ctx.fillStyle = '#25282f';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('세종', logoX + 12, logoY + 0.5);

                ctx.font = `700 16px ${sansFont}`;
                ctx.fillStyle = 'rgba(255,255,255,0.92)';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText('세종요리제과기술학원', logoX + 32, logoY + 0.5);

                ctx.font = `700 14px ${sansFont}`;
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillText('031-986-1933', baseW - 18, footerY + 10);

                ctx.font = `400 10px ${sansFont}`;
                ctx.fillStyle = '#9ca3af';
                ctx.fillText('김포시 김포대로 841, 6층', baseW - 18, footerY + 29);
            }
        } else {
            // Template V1
            if (showText) {
                const grad = ctx.createLinearGradient(0, baseH, 0, baseH * 0.35);
                grad.addColorStop(0, 'rgba(0,0,0,1)');
                grad.addColorStop(0.35, 'rgba(0,0,0,0.8)');
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, baseW, baseH);

                if (content.badgeText) {
                    const bSize = content.badgeStyle?.fontSize || 10;
                    ctx.font = `${content.badgeStyle?.fontWeight || '900'} ${bSize}px ${sansFont}`;
                    const bw = ctx.measureText(content.badgeText).width + 20;
                    const bh = bSize + 12;
                    ctx.fillStyle = 'rgba(255,255,255,0.9)';
                    ctx.fillRect(20, 20, bw, bh);
                    ctx.fillStyle = '#eab308';
                    ctx.fillRect(20, 20, 4, bh);
                    ctx.fillStyle = content.badgeStyle?.color || '#000000';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(content.badgeText, 30, 20 + bh / 2);
                }

                const centerX = baseW / 2;
                let cy = baseH * 0.37;

                if (content.subText) {
                    const sSize = content.subTextStyle?.fontSize || 14;
                    ctx.font = `${content.subTextStyle?.fontWeight || '700'} ${sSize}px ${sansFont}`;
                    ctx.fillStyle = content.subTextStyle?.color || '#facc15';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'top';
                    ctx.fillText(content.subText, centerX, cy);
                    cy += sSize + 6;
                }

                if (content.title) {
                    const tSize = content.titleStyle?.fontSize || 36;
                    ctx.font = `${content.titleStyle?.fontWeight || '900'} ${tSize}px ${juaFont}`;
                    ctx.fillStyle = content.titleStyle?.color || '#ffffff';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'top';
                    ctx.fillText(content.title, centerX, cy);
                    cy += tSize + 18;
                }

                const hasA = Boolean(
                    content.scheduleA &&
                    (content.scheduleA.label?.trim() ||
                        content.scheduleA.period?.trim() ||
                        content.scheduleA.time?.trim())
                );
                const hasB = Boolean(
                    content.scheduleB &&
                    (content.scheduleB.label?.trim() ||
                        content.scheduleB.period?.trim() ||
                        content.scheduleB.time?.trim())
                );
                const isSingleCol = (hasA && !hasB) || (!hasA && hasB);

                const boxW = Math.min(380, baseW - 32);
                const boxH = isSingleCol ? 112 : 88;
                const boxX = (baseW - boxW) / 2;
                const scale = content.scheduleScale || 1;
                const boxOpacity = content.scheduleBoxStyle?.opacity ?? 10;
                const boxColor = content.scheduleBoxStyle?.backgroundColor || '#ffffff';

                ctx.save();
                ctx.translate(centerX, cy);
                ctx.scale(scale, scale);
                ctx.translate(-centerX, 0);

                if (boxOpacity > 0 && (hasA || hasB)) {
                    drawRoundedRectPath(ctx, boxX, 0, boxW, boxH, 10);
                    ctx.fillStyle = hexToRgba(boxColor, boxOpacity / 100);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }

                const labelFallbackA = content.scheduleTextStyle?.labelColor || '#eff6ff';
                const labelFallbackB = content.scheduleTextStyle?.labelColor || '#faf5ff';
                const periodFallback = content.scheduleTextStyle?.periodColor || '#ffffff';
                const timeFallback = content.scheduleTextStyle?.timeColor || '#fde047';

                const cols = [
                    hasA
                        ? {
                            item: content.scheduleA,
                            cx: hasB ? boxX + boxW * 0.25 : boxX + boxW * 0.5,
                            pillBg: 'rgba(59,130,246,0.85)',
                            lbl: labelFallbackA,
                            lStyle: content.scheduleALabelStyle,
                            pStyle: content.scheduleAPeriodStyle,
                            tStyle: content.scheduleATimeStyle,
                        }
                        : null,
                    hasB
                        ? {
                            item: content.scheduleB,
                            cx: hasA ? boxX + boxW * 0.75 : boxX + boxW * 0.5,
                            pillBg: 'rgba(168,85,247,0.85)',
                            lbl: labelFallbackB,
                            lStyle: content.scheduleBLabelStyle,
                            pStyle: content.scheduleBPeriodStyle,
                            tStyle: content.scheduleBTimeStyle,
                        }
                        : null,
                ].filter((c): c is NonNullable<typeof c> => c !== null);

                if (hasA && hasB) {
                    ctx.fillStyle = 'rgba(255,255,255,0.2)';
                    ctx.fillRect(boxX + boxW / 2, 12, 1, boxH - 24);
                }

                for (const col of cols) {
                    if (col.item.label?.trim()) {
                        const lblSize = isSingleCol ? 14 : 12;
                        ctx.font = `700 ${lblSize}px ${sansFont}`;
                        const lw = ctx.measureText(col.item.label).width + (isSingleCol ? 24 : 16);
                        const lh = isSingleCol ? 22 : 18;
                        const ly = isSingleCol ? 14 : 10;
                        drawRoundedRectPath(ctx, col.cx - lw / 2, ly, lw, lh, lh / 2);
                        ctx.fillStyle = col.pillBg;
                        ctx.fill();
                        ctx.fillStyle = col.lStyle?.color || col.lbl;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(col.item.label, col.cx, ly + lh / 2);
                    }

                    if (col.item.period?.trim()) {
                        const pSize = isSingleCol ? 24 : 17;
                        ctx.font = `${isSingleCol ? 800 : 700} ${pSize}px ${juaFont}`;
                        ctx.fillStyle = col.pStyle?.color || periodFallback;
                        ctx.textBaseline = 'top';
                        ctx.fillText(
                            col.item.period,
                            col.cx,
                            isSingleCol ? (col.item.label?.trim() ? 42 : 20) : (col.item.label?.trim() ? 33 : 16)
                        );
                    }

                    if (col.item.time?.trim()) {
                        const tSize = isSingleCol ? 17 : 14;
                        ctx.font = `800 ${tSize}px ${sansFont}`;
                        ctx.fillStyle = col.tStyle?.color || timeFallback;
                        ctx.fillText(
                            col.item.time,
                            col.cx,
                            isSingleCol ? (col.item.label?.trim() ? 74 : 52) : (col.item.label?.trim() ? 56 : 40)
                        );
                    }
                }
                ctx.restore();
            }

            if (showText && content.footerContact) {
                const fh = 40;
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.fillRect(0, baseH - fh, baseW, fh);
                ctx.font = `500 12px ${sansFont}`;
                ctx.fillStyle = content.footerStyle?.color || '#d1d5db';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(content.footerContact, baseW / 2, baseH - fh / 2);
            }
        }

        ctx.restore();
    }

    return { canvas, actualDpi };
}

export async function exportPopupToPdf(
    popup: ExportablePopup,
    paperSize: PosterPaperSize = 'A4',
    imageFit: 'cover' | 'contain' = 'cover',
    dpi: PosterDpi = 600
): Promise<number> {
    await ensureJsPdfLoaded();
    const { canvas, actualDpi } = await renderPosterCanvas(popup, paperSize, imageFit, dpi);
    const { mmW, mmH } = PAPER_MM[paperSize];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const JsPDF = (window as any).jspdf.jsPDF;
    const pdf = new JsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: paperSize.toLowerCase(),
        compress: true,
    });

    // Lossless PNG for 600 DPI razor-sharp text & zero compression artifacts
    const usePng = actualDpi >= 450;
    const dataUrl = usePng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.98);
    pdf.addImage(dataUrl, usePng ? 'PNG' : 'JPEG', 0, 0, mmW, mmH, undefined, 'NONE');

    const safeTitle = (popup.title || '세종요리제과기술학원_포스터').replace(/[\\/:*?"<>|]/g, '_');
    pdf.save(`${safeTitle}_${paperSize}_${actualDpi}DPI_실사포스터.pdf`);
    return actualDpi;
}

export async function printPosterFullBleed(
    popup: ExportablePopup,
    paperSize: PosterPaperSize = 'A4',
    imageFit: 'cover' | 'contain' = 'cover',
    dpi: PosterDpi = 600
): Promise<void> {
    const { canvas } = await renderPosterCanvas(popup, paperSize, imageFit, dpi);
    const { mmW, mmH } = PAPER_MM[paperSize];
    const dataUrl = canvas.toDataURL('image/png');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
        document.body.removeChild(iframe);
        throw new Error('인쇄 프레임 생성 실패');
    }

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${popup.title || '포스터 인쇄'}</title>
<style>
  @page {
    size: ${paperSize} portrait;
    margin: 0mm !important;
  }
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    width: ${mmW}mm;
    height: ${mmH}mm;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    background: #ffffff;
  }
  img {
    display: block;
    width: 100vw;
    height: 100vh;
    object-fit: fill;
  }
  @media print {
    html, body {
      width: 100%;
      height: 100%;
    }
    img {
      width: 100%;
      height: 100%;
    }
  }
</style>
</head>
<body>
  <img src="${dataUrl}" alt="Poster" />
</body>
</html>`);
    doc.close();

    const imgEl = doc.querySelector('img');
    await new Promise<void>((resolve) => {
        if (imgEl && !imgEl.complete) {
            imgEl.onload = () => resolve();
            imgEl.onerror = () => resolve();
        } else {
            resolve();
        }
    });

    setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
            if (iframe.parentNode) document.body.removeChild(iframe);
        }, 1500);
    }, 150);
}
