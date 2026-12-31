import { Suspense } from "react";
import BakingSubNav from "@/components/BakingSubNav";

interface BakingCourseShellProps {
    title: React.ReactNode;
    children: React.ReactNode;
    contentClassName?: string;
    extraFooter?: React.ReactNode;
}

/**
 * Shared frame for all Baking course tabs, boards, and gallery pages.
 * Keeps heading position, BakingSubNav placement, divider line, and minimum
 * desktop height identical to /course/baking (제과제빵과정 개요).
 */
export default function BakingCourseShell({
    title,
    children,
    contentClassName = "",
    extraFooter,
}: BakingCourseShellProps) {
    return (
        <div className="container_2" style={{ flexGrow: 1 }}>
            <div className="sub_title_381227_">
                <h1 className="text-2xl font-bold mb-4">{title}</h1>
            </div>

            <Suspense fallback={null}>
                <BakingSubNav />
            </Suspense>

            <div style={{ marginBottom: '20px' }}>
                <span className="solid_line_381231_"></span>
            </div>

            <div className={`font-sans lg:min-h-[760px] flex flex-col ${contentClassName}`}>
                {children}
            </div>

            {extraFooter}
        </div>
    );
}
