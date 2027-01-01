import JobSidebar from "@/components/JobSidebar";

/**
 * Shared 2-column frame for 취업정보 (/job/openings, /job/seekers) so both
 * boards share identical container padding, card styling, and height.
 */
export default function JobPageShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <div className="flex flex-col xl:flex-row gap-10">
                <div className="w-full xl:w-[250px] flex-shrink-0">
                    <JobSidebar />
                </div>
                <div className="flex-grow min-w-0">
                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 min-h-[600px]">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
