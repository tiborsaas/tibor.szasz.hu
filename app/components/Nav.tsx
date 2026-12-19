import Link from "next/link";

export function Nav() {
    return (
        <nav className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6 border-b border-border-subtle">
            <Link
                href="/"
                className="font-mono text-sm font-normal tracking-wider text-offwhite hover:text-accent transition-colors"
                style={{ fontFamily: "var(--font-jetbrains), 'Courier New', monospace" }}
            >
                TS://
            </Link>
            <div className="flex nav-wrap gap-x-5 gap-y-2 sm:gap-8 font-mono text-sm">
                <Link
                    href="/"
                    className="text-offwhite-dim hover:text-accent transition-colors"
                >
                    [Index]
                </Link>
                <Link
                    href="/blog"
                    className="text-offwhite-dim hover:text-accent transition-colors"
                >
                    [Archive]
                </Link>
                <Link
                    href="/projects"
                    className="text-offwhite-dim hover:text-accent transition-colors"
                >
                    [Projects]
                </Link>
                <Link
                    href="/experiments"
                    className="text-offwhite-dim hover:text-accent transition-colors"
                >
                    [Experiments]
                </Link>
            </div>
        </nav>
    );
}
