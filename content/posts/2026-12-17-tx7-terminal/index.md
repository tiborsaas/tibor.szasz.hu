---
title: TX-7 Terminal
slug: tx7-terminal
date: '2026-12-17'
published: true
excerpt: >-
  A retro-futuristic 3D CRT terminal rendered with Three.js and native
  HTML-in-Canvas.
tags: experiments
url: /experiments/03-tx7-terminal/
hero: /api/content-media/2026-12-17-tx7-terminal/hero.webp
updated_at: 1797694147097
---
HTML in canvas is a relatively new technology which landed in Chrome recently. Basically you can render HTML elements in a WebGL environment as a texture. 

This was possible to do before, but you had to manually render the DOM to a texture and apply it to a geometry. This obviously has some performance hit, but now the process is handled by the browser itself and the whole pipeline is much more streamlined. 

I too my love for retro terminals and glowing monochrome screens to a ride. TX-7 Terminal is an interactive WebGL and HTML-in-Canvas experiment: a weathered retro-futuristic CRT console sitting in a dark studio, where live browser-laid-out HTML panes and rotary controls are painted directly into a curved P1 green phosphor tube shader.

[Launch the TX-7 Terminal experiment →](/experiments/03-tx7-terminal/)

Every glyph on the screen is real HTML selectable, focusable, and accessible. The test is transformed through a glass tube warp for pointer hit-testing and keyboard navigation, alongside interactive distortion and audio drone controls.
