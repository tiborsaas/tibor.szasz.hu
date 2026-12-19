---
title: 'Oxide CMS: an embeddable headless CMS in Rust'
slug: oxide-cms
date: '2026-12-18'
published: true
excerpt: >-
  I built Oxide CMS, a fast, secure headless CMS crate for Rust on top of Axum
  and SQLite. Bring your own frontend, build your own admin, or wire it straight
  into any service or agent.
tags: projects
hero: /api/content-media/2026-12-18-oxide-cms/hero.webp
updated_at: 1797686500371
---
I just put up the landing page and initial `v0.0.1` alpha release for [Oxide CMS](https://tiborsaas.github.io/oxide-cms/), an embeddable headless CMS library for Rust built on Axum and SQLite. It's up on [crates.io](https://crates.io/crates/oxide-cms), source is live on [GitHub](https://github.com/tiborsaas/oxide-cms).

I've built dozens of CMS systems over the years and built on many of existing ones so I felt I needed to try something new from the architectural perspective.

Most CMS options pull you toward one of two extremes. On one side you have heavy monoliths that ship their own database setup, template engine and admin panel, and start fighting you the moment you want full control over performance or layout. On the other side you have SaaS headless CMS platforms, which mean extra network hops, rate limits, and recurring bills just to query a handful of Markdown articles, not to mention vendor lockin.

I wanted something much smaller with a laser focus: a Rust crate you drop straight into your binary. Point it at a SQLite file, let it setup itself and get right into building the actual product.

## The Architecture

Oxide deliberately refuses to be a batteries included setup. Instead, it splits cleanly into three concerns: the core data engine, your frontend, and whatever you use to write and manage content. This setup mostly helps with not reinventing the wheel each time I need a custom CMS, but also giving me an enormous flexibility to design around it. Thanks to the simplicity of the setup performance is excellent. 

### 1. The Oxide Core: speed and security

At the center is `oxide-cms`, a library crate rather than a separate daemon. It runs in-process inside your Rust application on top of Axum 0.8, `sqlx`, and SQLite. On first connect, it creates and indexes the tables (`posts`, `categories`, `tags`, `post_tags`) automatically, no manual migration scripts.

Security stays tight and predictable by keeping the surface area small. Database operations require authenticated admin credentials via a JWT Bearer tokens, enforced by Axum extractors (`AdminUser` for writes, `OptionalAdminUser` so anonymous reads only ever see published posts while admins can inspect drafts).

### 2. Embed it and build the custom frontend

Oxide ships zero templates, zero themes, and zero opinions about how your site should look. You are expected to build your own presentation layer, which is the whole point.

If you want a single-binary, server-side rendered site in Rust, `oxide-cms` ships with [Tera template engine](https://docs.rs/tera/latest/tera/). In the Axum server pass the returned structs straight into your templates. If you'd rather build the frontend in Next.js, Astro, Svelte, or a static site generator, mount the REST router under `/api` and pull your content as JSON and markdown.

### 3. Build your own admin

Just like there is no bundled theme, Oxide doesn't lock you into a generic one-size-fits-all admin panel. Use this one liner: `.nest("/api", oxide_cms::api_router())` which gives you the full authenticated CRUD API for posts, categories, tags, and auth.

From there, you decide how content gets written and mutated:

- **Build a custom admin UI** tailored to your exact editorial workflow instead of wrestling with someone else's form builder.
- **Embed it into an existing project or service** that just needs structured articles, changelogs, docs, or release notes alongside its own SQLite tables and routes.
- **Connect it to agents and automation** so scripts, ingestion pipelines, or AI agents can draft, tag, and publish directly through the API or MCP workflows.

## Wiring It Up

The full REST API takes about a dozen lines of Rust to get it up and running:

```rust
use oxide_cms::{api_router, init_db, list_articles, AppConfig, AppState};

#[tokio::main]
async fn main() {
    let config = AppConfig::from_env();
    let pool   = init_db(&config.database_url).await.unwrap(); // migrates itself

    // read straight from the pool: zero HTTP, zero serialization overhead
    let posts = list_articles(&pool, Some(10), None).await.unwrap();

    // full REST API (posts, categories, tags, auth) in one line
    let app = axum::Router::new()
        .nest("/api", api_router())
        .with_state(AppState { pool, config });

    axum::serve(
        tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap(),
        app,
    )
    .await
    .unwrap();
}
```

## Try It Out

Oxide CMS is still early (`v0.0.1`), dual-licensed under MIT / Apache-2.0, and installable right now with `cargo add oxide-cms`. There is also an [`llms.txt`](https://tiborsaas.github.io/oxide-cms/llms.txt) on the site with a complete SSR reference layout so you can hand it straight to a coding agent to scaffold a new site or wire Oxide into an existing repo.

Check out the project page at [tiborsaas.github.io/oxide-cms](https://tiborsaas.github.io/oxide-cms/) or dive into the source on [GitHub](https://github.com/tiborsaas/oxide-cms).
