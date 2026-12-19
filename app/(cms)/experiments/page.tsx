import Link from "next/link";
import { getAllPosts } from "@/lib/posts";
import { SystemStatus } from "../../components/SystemStatus";

export const metadata = {
  title: "Experiments — Tibor Szász",
  description: "Interactive prototypes, shaders, and web platform explorations.",
};

function hasExperimentTagOrCategory(tags?: string, category?: string): boolean {
  const combined = [tags, category].filter(Boolean).join(",");
  if (!combined) return false;
  return combined
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .some((item) => item === "experiments" || item === "experiment");
}

/** Micrographic: oscilloscope / reticle experiment symbol */
function ExperimentGlyph() {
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
      <circle cx="7" cy="7" r="6" stroke="#00FF41" strokeWidth="0.75" />
      <circle cx="7" cy="7" r="2.25" fill="#00FF41" fillOpacity="0.35" stroke="#00FF41" strokeWidth="0.75" />
      <line x1="7" y1="0" x2="7" y2="3" stroke="#00FF41" strokeWidth="0.75" />
      <line x1="7" y1="11" x2="7" y2="14" stroke="#00FF41" strokeWidth="0.75" />
      <line x1="0" y1="7" x2="3" y2="7" stroke="#00FF41" strokeWidth="0.75" />
      <line x1="11" y1="7" x2="14" y2="7" stroke="#00FF41" strokeWidth="0.75" />
    </svg>
  );
}

export default async function ExperimentsPage() {
  const allPosts = await getAllPosts();
  const posts = allPosts.filter((p) => hasExperimentTagOrCategory(p.tags, p.category));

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
          <ExperimentGlyph />
          Experiments
        </h1>
        <p className="font-mono text-sm text-offwhite-dim">
          Interactive prototypes, shaders, and web platform explorations — {posts.length}{" "}
          {posts.length === 1 ? "entry" : "entries"}
        </p>
      </header>

      {posts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {posts.map((post) => {
            const href = post.url || `/post/${post.slug}`;
            const useNativeAnchor = Boolean(
              post.url && (post.url.startsWith("/experiments/") || /^https?:\/\//.test(post.url))
            );
            const linkClassName =
              "group block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

            const card = (
              <article className="h-full grid grid-rows-[auto_1fr] border border-border-subtle group-hover:border-accent group-focus-visible:border-accent bg-ink transition-colors duration-300 scanline-hover">
                {post.cover_image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.cover_image}
                    alt=""
                    className="block w-full aspect-[16/10] object-cover bg-ink-light opacity-90 group-hover:opacity-100 transition-opacity duration-300"
                  />
                ) : (
                  <div
                    className="w-full aspect-[16/10] flex items-center justify-center micro-grid-bg bg-ink-light"
                    aria-hidden="true"
                  >
                    <svg width="56" height="56" viewBox="0 0 64 64" fill="none" className="opacity-20">
                      <rect x="2" y="2" width="60" height="60" stroke="#00FF41" strokeWidth="0.5" />
                      <circle cx="32" cy="32" r="18" stroke="#00FF41" strokeWidth="0.5" />
                      <circle cx="32" cy="32" r="4" fill="#00FF41" opacity="0.6" />
                      <line x1="32" y1="0" x2="32" y2="64" stroke="#00FF41" strokeWidth="0.25" opacity="0.4" />
                      <line x1="0" y1="32" x2="64" y2="32" stroke="#00FF41" strokeWidth="0.25" opacity="0.4" />
                    </svg>
                  </div>
                )}
                <h2 className="p-5 font-display text-xl md:text-2xl leading-tight border-t border-border-subtle group-hover:border-accent group-hover:text-accent transition-colors duration-300">
                  {post.title}
                </h2>
              </article>
            );

            return useNativeAnchor ? (
              <a key={post.slug} href={href} className={linkClassName}>
                {card}
              </a>
            ) : (
              <Link key={post.slug} href={href} className={linkClassName}>
                {card}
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
            ERR: NO_EXPERIMENTS_FOUND
          </p>
          <p className="font-mono text-xs text-offwhite-dim mt-2 opacity-50">
            Tag or categorize posts with &ldquo;experiments&rdquo; to display them here.
          </p>
        </div>
      )}

      <SystemStatus />
    </div>
  );
}
