interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <>
            <div className="flex min-h-screen items-center justify-center bg-[#0B0C0E] px-6 text-[#EAE8E1]">
                <main className="flex items-center gap-4 border border-white/10 bg-[#101215] px-6 py-4 text-[#9498A0]">
                    <span className="border-r border-white/10 pr-4 font-mono text-lg font-medium text-[#EAE8E1]">
                        {error.status}
                    </span>
                    <p className="text-sm">{error.message}</p>
                </main>
            </div>
        </>
    );
}
