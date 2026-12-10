# customer-theme

A Claude Code plugin that gives each working folder a light theme taken from a customer's website, so you can tell at a glance which customer or project a session belongs to: the customer's logo in the corner, a palette from their brand colors, and an illustrated, gently animated backdrop.

The backdrop and its animations are generated automatically from the content of the site: Claude reads what the company does, makes or sells, and draws a scene about it (a ferry rocking on the sea for a shipping line, a wine bar for a drinks company, a building breathing clean air for an air-filter maker), with motion that fits it.

| Calm: context below 15% | Busy: level 5, context above 75% |
|---|---|
| ![The Anthropic theme at the base level: logo top left, a reader under a tree on a warm hillside](docs/anthropic-base-level.png) | ![The same theme previewed at level 5: a storm of loose pages blowing across the scene](docs/anthropic-level-5.png) |

The theme made by `/customer-theme anthropic.com` in the Claude desktop app. On the right, `/customer-theme level 5` previews the busiest scene.

## Install

At the prompt of a terminal session:

```
/plugin install customer-theme --marketplace mauroboffardi-vi/claude-customer-theme
```

From a shell:

```
claude plugin install customer-theme --marketplace mauroboffardi-vi/claude-customer-theme
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `mauroboffardi-vi/claude-customer-theme`, then **Add plugin**.

Themes show in the Claude desktop app (Code tab) and the mobile app; the terminal draws none.

## Use

```
/customer-theme anthropic.com                      build the theme for this folder and apply it
/customer-theme anthropic.com "Anthropic – docs"   also file the folder's sessions under that sidebar section
/customer-theme                                    show which theme this folder uses
/customer-theme level 5                            preview the busiest scene (level auto follows the context again)
/customer-theme off                                remove the theme from this folder
/customer-theme help                               a short guide (English, Italian or Finnish, from your language setting)
```

What `/customer-theme <domain>` does:

1. Claude visits the site and finds the company name, what it makes or sells, and its brand colors.
2. It finds the logo as SVG. If there is only a PNG/JPG, it vectorizes it locally with [vtracer](https://github.com/visioncortex/vtracer) (Python; Claude asks before installing it). Nothing is sent to an online service.
3. It draws a flat, slightly desaturated SVG illustration of what the company makes, with slow, subtle motion.
4. The tool `apply_customer_theme` builds a light-only palette from the brand colors, pins the logo at the top left (clear of the sidebar), saves everything for the folder and applies it.

Every new session that starts in the same folder gets the theme automatically. Themes are stored on your own computer.

## Context levels

The backdrop gets busier as the conversation's context fills: level 1 from 15%, 2 from 30%, 3 from 45%, 4 from 60% and 5 from 75%. Levels 1–3 add life to the scene; levels 4 and 5 show a "problem" that fits the business (a storm at sea, smog, a packed bar), a hint that it is time to compact or start a new session.

## Sidebar sections

The desktop app does not let a plugin rename a folder in the sidebar. With a section name, `/customer-theme` creates (or reuses) a sidebar section of that name and files the folder's sessions under it; the app asks before moving other sessions. New sessions are not filed automatically: drag them in, or run the command again.

## License

MIT
