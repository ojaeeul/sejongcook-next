import InfoSidebar from "@/components/InfoSidebar";

interface InfoPageShellProps {
    title: React.ReactNode;
    children: React.ReactNode;
    isEdit?: boolean;
    id?: string;
    footerAction?: React.ReactNode;
    extraFooter?: React.ReactNode;
}

/**
 * Shared 2-column frame for 자격증&진학 (/info/*) pages.
 * Fixes the desktop card height to match /info/schedule (자격시험일정) while
 * scrolling longer content inside the card so every tab keeps identical height.
 */
export default function InfoPageShell({
    title,
    children,
    isEdit = false,
    id,
    footerAction,
    extraFooter,
}: InfoPageShellProps) {
    return (
        <div className="flex-grow min-w-0" id={id}>
            <div className={`bg-white rounded-lg shadow-sm border border-gray-100 p-6 min-h-[600px] flex flex-col ${isEdit ? '' : 'xl:h-[1220px]'}`}>
                <div className="mb-6 flex-shrink-0">
                    <h1 className="text-3xl font-bold mb-4 text-black">{title}</h1>
                    <div className="border-b-2 border-black pb-2"></div>
                </div>

                <div className={`font-sans flex-1 min-h-0 ${isEdit ? '' : 'xl:overflow-y-auto xl:pr-2'}`}>
                    {children}
                </div>

                {!isEdit && footerAction && (
                    <div className="flex-shrink-0 pt-2">
                        {footerAction}
                    </div>
                )}

                {extraFooter}
            </div>
        </div>
    );
}

export function InfoPageContainer({ children }: { children: React.ReactNode }) {
    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <div className="layout_381226_ grid_left flex flex-col xl:flex-row gap-10">
                <div className="w-full xl:w-[250px] flex-shrink-0">
                    <InfoSidebar />
                </div>
                {children}
            </div>
        </div>
    );
}
