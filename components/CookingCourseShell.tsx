import { Suspense } from "react";
import CookingSubNav from "@/components/CookingSubNav";

interface CookingCourseShellProps {
    title: React.ReactNode;
    children: React.ReactNode;
    contentClassName?: string;
    extraFooter?: React.ReactNode;
}

/**
 * Shared frame for Cooking course tabs and board pages so heading position,
 * CookingSubNav placement, divider line, and minimum desktop height stay
 * aligned with /course/cooking/license (조리교육과정 개요).
 */
export default function CookingCourseShell({
    title,
    children,
    contentClassName = "",
    extraFooter,
}: CookingCourseShellProps) {
    return (
        <div className="container_2" style={{ flexGrow: 1 }}>
            <div className="sub_title_381227_">
                <h1 className="text-2xl font-bold mb-4">{title}</h1>
            </div>

            <Suspense fallback={null}>
                <CookingSubNav />
            </Suspense>

            <div style={{ marginBottom: '20px' }}>
                <span className="solid_line_381231_"></span>
            </div>

            <div className={`font-sans lg:min-h-[1060px] flex flex-col ${contentClassName}`}>
                {children}
            </div>

            {extraFooter}
        </div>
    );
}
