import Link from "next/link";
import { getAllPosts } from "@/lib/posts";
import { SystemStatus } from "../../components/SystemStatus";

export const metadata = {
  title: "Projects — Tibor Szász",
  description: "Things built, shipped, and iterated.",
};

function formatDate(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

function hasProjectTag(tags?: string): boolean {
  if (!tags) return false;
  return tags
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .some((tag) => tag === "projects" || tag === "project");
}

/** Micrographic: modular project-grid symbol */
function ProjectGlyph() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="inline-block opacity-60"
    >
      <rect x="0" y="0" width="6" height="6" stroke="#00FF41" strokeWidth="0.75" />
      <rect x="8" y="0" width="6" height="6" stroke="#00FF41" strokeWidth="0.75" />
      <rect x="0" y="8" width="6" height="6" stroke="#00FF41" strokeWidth="0.75" />
      <rect x="8" y="8" width="6" height="6" fill="#00FF41" fillOpacity="0.35" stroke="#00FF41" strokeWidth="0.75" />
    </svg>
  );
}

export default async function ProjectsPage() {
  const allPosts = await getAllPosts();
  const posts = allPosts.filter((p) => hasProjectTag(p.tags));

  return (
    <div className="py-16">
      <header className="mb-20">
        {/* Micrographic marker row */}
        <div className="flex items-center gap-2 mb-4 font-mono text-xs text-offwhite-dim opacity-50" aria-hidden="true">
          {Array.from({ length: 20 }).map((_, i) => (
            <span
              key={i}
              style={{
                display: "inline-block",
                width: 2,
                height: i % 4 === 0 ? 10 : i % 3 === 0 ? 6 : 4,
                background: "#00FF41",
                opacity: i % 5 === 0 ? 0.8 : 0.3,
              }}
            />
          ))}
        </div>
        <h1 className="font-display text-5xl md:text-7xl mb-4 flex items-center gap-4">
          <ProjectGlyph />
          Projects
        </h1>
        <p className="font-mono text-sm text-offwhite-dim">
          Things built, shipped, and iterated — {posts.length}{" "}
          {posts.length === 1 ? "entry" : "entries"}
        </p>
      </header>

      {posts.length > 0 ? (
        <div className="flex flex-col gap-8">
          {posts.map((post, idx) => {
            return (
              <Link
                key={post.slug}
                href={`/post/${post.slug}`}
                className="group relative grid grid-cols-1 md:grid-cols-2 gap-0 border border-border-subtle hover:border-accent bg-ink transition-colors duration-300 scanline-hover"
              >
                {/* Left panel: image only */}
                <div className="relative overflow-hidden micro-grid-bg min-h-[220px] md:min-h-[280px] bg-ink-light">
                  {post.cover_image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.cover_image}
                      alt={`Cover for ${post.title}`}
                      className="w-full h-full object-cover object-left-top absolute inset-0 opacity-85 group-hover:opacity-100 transition-opacity duration-300"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center micro-grid-bg">
                      <svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="opacity-20">
                        <rect x="2" y="2" width="60" height="60" stroke="#00FF41" strokeWidth="0.5" />
                        <rect x="12" y="12" width="40" height="40" stroke="#00FF41" strokeWidth="0.5" />
                        <rect x="22" y="22" width="20" height="20" stroke="#00FF41" strokeWidth="0.5" />
                        <rect x="29" y="29" width="6" height="6" fill="#00FF41" opacity="0.6" />
                        <line x1="32" y1="0" x2="32" y2="64" stroke="#00FF41" strokeWidth="0.25" opacity="0.4" />
                        <line x1="0" y1="32" x2="64" y2="32" stroke="#00FF41" strokeWidth="0.25" opacity="0.4" />
                      </svg>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 w-4 h-4 border-t border-l border-accent opacity-60" aria-hidden="true" />
                  <div className="absolute bottom-2 right-2 w-4 h-4 border-b border-r border-accent opacity-60" aria-hidden="true" />
                </div>

                {/* Right panel: metadata, title, and description */}
                <div className="p-6 md:p-8 flex flex-col justify-between border-t md:border-t-0 md:border-l border-border-subtle group-hover:border-accent transition-colors duration-300">
                  <div>
                    <div className="font-mono text-xs text-offwhite-dim mb-3 flex items-center justify-between gap-3">
                      <span>{formatDate(Number(post.created_at))}</span>
                      <span className="opacity-30 select-none" aria-hidden="true">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <h2 className="font-display text-2xl md:text-3xl leading-tight mb-4 group-hover:text-accent transition-colors">
                      {post.title}
                    </h2>

                    {post.excerpt && (
                      <p className="font-body text-sm text-offwhite-dim leading-relaxed line-clamp-4">
                        {post.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="font-mono text-xs text-offwhite-dim mt-6 pt-4 border-t border-border-subtle flex items-center justify-end">
                    <span className="text-accent inline-block transition-transform duration-200 group-hover:translate-x-1">→</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="py-24 text-center">
          <div className="font-mono text-xs text-offwhite-dim mb-6 opacity-40" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="mx-auto mb-4">
              <rect x="1" y="1" width="30" height="30" stroke="#00FF41" strokeWidth="0.5" strokeDasharray="3 3" />
              <line x1="16" y1="0" x2="16" y2="32" stroke="#00FF41" strokeWidth="0.5" opacity="0.4" />
              <line x1="0" y1="16" x2="32" y2="16" stroke="#00FF41" strokeWidth="0.5" opacity="0.4" />
            </svg>
          </div>
          <p className="font-mono text-sm text-offwhite-dim">
            ERR: NO_PROJECTS_FOUND
          </p>
          <p className="font-mono text-xs text-offwhite-dim mt-2 opacity-50">
            Tag blog posts with &ldquo;projects&rdquo; to display them here.
          </p>
        </div>
      )}

      <SystemStatus />
    </div>
  );
}
