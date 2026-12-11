import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { helpFor } from './help'
import { buildPalette, isHex } from './palette'
import type { Brand } from './palette'
import { compose, levelsIn, readPiece, tooLong } from './scene'
import type { Piece } from './scene'

const TOOL = 'apply_customer_theme'
const SCENE = 'customer'

/** What is kept per working folder, in the plugin's store. */
type Saved = {
  version: 1
  name: string
  domain: string
  brand: Brand
  scene: Piece
  logo: Piece
  alt: string
  sceneOpacity: number
  /** How opaque the frosted chat panels are over the scene; absent, GLASS_OPACITY. */
  glassOpacity?: number
  logoBackground?: string
  logoX?: number
  logoY?: number
  /** The sidebar section the folder's sessions are filed under. */
  sectionName?: string
  updatedAt: string
}

const keyFor = (root: string) => `folder:${root}`

// The desktop app frosts its panels over the backdrop: light enough to let the scene through.
const GLASS_BLUR = 6
const GLASS_OPACITY = 0.35

// The drawing the Backdrop hook shows; rebuilt at every start and apply.
let backdrop: { svg: string; alt: string } | undefined
// The theme shown, and how many of its scene's extra layers show.
let current: Saved | undefined
let level = 0
// A level the person asked to preview, in place of the context's.
let preview: number | undefined
// The folder key and save time of what this session last showed (shownAt undefined: no theme).
let shownKey: string | undefined
let shownAt: string | undefined

// Context fill (percent) at which each scene level starts: lvl1 .. lvl5.
const THRESHOLDS = [15, 30, 45, 60, 75]
const MAX_LEVEL = THRESHOLDS.length

/** Context fill to scene level: how many thresholds it has passed. */
const levelFor = (percent: number | undefined): number =>
  percent === undefined ? 0 : THRESHOLDS.filter(start => percent >= start).length

const drawBackdrop = (saved: Saved, page: string) => {
  backdrop = {
    svg: compose(saved.scene, saved.logo, {
      page,
      sceneOpacity: saved.sceneOpacity,
      logoBackground: saved.logoBackground,
      logoX: saved.logoX,
      logoY: saved.logoY,
      level,
    }),
    alt: saved.alt,
  }
}

/** Reads the context fill and redraws the backdrop when its level moves. */
const refreshLevel = async ($: EngineInterface) => {
  let wanted = preview
  if (wanted === undefined) {
    try {
      wanted = levelFor((await $.session.usage()).context.percent)
    } catch {
      return
    }
  }
  if (wanted === level) {
    return
  }
  level = wanted
  if (current !== undefined && levelsIn(current.scene) > 0) {
    drawBackdrop(current, buildPalette(current.name, current.brand).page)
    $.ui.invalidate('ui.render')
  }
}

const lookFor = (saved: Saved): { look: ThemeSetArgs; problems: string[]; svg: string } => {
  const palette = buildPalette(saved.name, saved.brand)
  const svg = compose(saved.scene, saved.logo, {
    page: palette.page,
    sceneOpacity: saved.sceneOpacity,
    logoBackground: saved.logoBackground,
    logoX: saved.logoX,
    logoY: saved.logoY,
    level,
  })
  const look: ThemeSetArgs = {
    colors: palette.colors,
    overrideColorScheme: 'light',
    backdrop: { scene: SCENE, glass: { blur: GLASS_BLUR, tint: palette.page, opacity: saved.glassOpacity ?? GLASS_OPACITY } },
    style: palette.style,
  }

  return { look, problems: palette.problems, svg }
}

const show = async ($: EngineInterface, saved: Saved) => {
  current = saved
  const { look, problems, svg } = lookFor(saved)
  backdrop = { svg, alt: saved.alt }
  let result
  try {
    result = await $.theme.set(look)
  } catch (error) {
    // An older build may refuse `style`: set the rest.
    $.ui.log(`customer-theme: ${String(error)}`)
    const { style: _style, ...rest } = look
    result = await $.theme.set(rest)
  }

  return { result, problems }
}

/**
 * Shows the folder's saved theme when it differs from what this session shows,
 * or takes the theme down when the folder has none. A session can start before
 * it knows its folder (the desktop app keeps spare sessions ready and moves
 * them in), and another session can rebuild the theme meanwhile: so this runs
 * at the start and again at every turn.
 */
const sync = async ($: EngineInterface) => {
  const key = keyFor(await $.session.root())
  const stored = (await $.store.get(key)) as Saved | undefined
  const saved = stored?.version === 1 ? stored : undefined
  if (key === shownKey && saved?.updatedAt === shownAt) {
    return
  }
  const hadTheme = shownAt !== undefined
  shownKey = key
  shownAt = saved?.updatedAt
  if (saved === undefined) {
    if (hadTheme) {
      current = undefined
      backdrop = undefined
      await $.theme.clear()
    }

    return
  }
  current = saved
  await refreshLevel($)
  const { result } = await show($, saved)
  $.ui.status(result.isDrawn ? undefined : `Customer theme: ${result.reason}`)
}

const INSTRUCTIONS = (target: string, root: string, section: string | undefined) => `Build a customer theme for this working folder (${root}) from the website ${target}. Work through these steps, then call the tool mcp__customer-theme__${TOOL}.

1. Visit the site (WebFetch, or the built-in browser if the page needs JavaScript). Find the company's name, what it makes or sells, and its brand colors: <meta name="theme-color">, CSS custom properties, header, buttons and links. Prefer the colors that identify the brand over neutral grays.

2. Find the logo, and save it as an SVG file in your scratchpad (or a temp folder), never in the project:
   - best: an inline <svg> in the header, or an <img>/<link> pointing at a .svg file; download it with curl;
   - if the page is unclear, search the web (Wikimedia Commons often has official SVG logos);
   - if only a raster (PNG/JPG/WebP) exists, vectorize it locally, never through an online service: upscale small images first (magick in.png -resize 400% big.png), then run vtracer through Python: python3 -c "import vtracer; vtracer.convert_image_to_svg_py('big.png','logo.svg',colormode='color',mode='spline',filter_speckle=8,color_precision=6,layer_difference=24)". If vtracer is missing, ask the person before installing it (python3 -m pip install --user vtracer). Drop the background shape if the tracer added one.
   The logo must be pure vector: no <image>, <script>, href or external url(). Open the result to check it looks right.

3. Draw the backdrop scene as an SVG file of your own: a calm, flat illustration of what the company makes or sells (children in colorful clothes playing in the snow for a kids' outdoor clothing brand; a ferry on the sea for a shipping line; a wine bar for a drinks company). Rules:
   - viewBox="0 0 1600 1000"; light, airy, slightly desaturated colors from the brand palette; no text and no logos in the scene;
   - composition: put the main subject center-left, roughly between x 250 and x 1000, so it stays visible when the app's side panel covers the right of the window. Fill the right third with light, continuous background only (sky, water, snow, hills, a wall) that can be covered without losing anything. The middle may hold part of the subject, since the chat panels are frosted over it; keep the bottom fifth quiet (the message box sits there). The logo sits top left, from about x 330 to 560 and y 70 to 150: no large, still part of the drawing there; moving elements (snow, birds, clouds) may pass over it;
   - gentle but clearly noticeable motion with CSS in a <style> inside the SVG (falling snow, a ship rocking about 8px, waves drifting about 100px, steam rising): loops of 9 to 40s with ease-in-out, nothing that flashes or blinks; every moving part must also look finished when still;
   - context layers: the scene grows busier as the conversation's context fills, so a crowded scene warns that the context is getting full. Draw a calm base scene, then put extra elements in groups with class="lvl1" through class="lvl5". lvl1 shows from 15% context, lvl2 from 30%, lvl3 from 45%, lvl4 from 60%, lvl5 from 75%; the base alone shows below 15%. lvl1-lvl3 add more of the scene's own life (more snowflakes, waves, gulls, leaves). lvl4 and lvl5 turn it into a visible problem fitting the business: a blizzard, a storm with rough sea, smog in clean air, a packed bar. At lvl5 the scene may be crowded and restless, also toward the middle, as long as messages stay readable over it;
   - pure vector, no <image>, href, <use>, filters or CDATA; comments plain or none; under 35,000 characters.

4. Call mcp__customer-theme__${TOOL} with the absolute paths of both files, the name, the domain, the brand colors (six-digit hex) and a short alt text for the scene. If it reports a problem, fix the files or colors and call it again. A logo meant for dark headers (white) needs logoBackground set to the brand's dark color.

${
  section
    ? `5. Pass sectionName "${section}" to the tool. Then file this folder's sessions under a Code-tab sidebar section of that name: find it with mcp__ccd_sidebar__list_sections (or create it with mcp__ccd_sidebar__create_section, which returns the existing one if the name is taken), move this session there with mcp__ccd_sidebar__move_sessions (session_ids ["self"]), and also move the other active sessions that run in this same folder if mcp__ccd_session_mgmt__list_sessions shows their folder (the app asks the person before moving those). Load these tools with ToolSearch if needed.`
    : '5. No sidebar section was asked for: skip it.'
}

6. Tell the person, in their language, what you picked (colors, logo source, scene${section ? ', section' : ''}) and ask them to look at the result.`

/** Serves the apply tool: checks the files, saves the theme for the folder, shows it. */
const applyTheme = async ($: EngineInterface, e: unknown) => {
  const input = e as unknown as Record<string, unknown>
  const text = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim() : '')
  const name = text('name')
  const domain = text('domain')
  const problems: string[] = []
  if (name === '' || domain === '') {
    problems.push('name and domain are required.')
  }
  for (const k of ['primary', 'secondary', 'accent', 'logoBackground']) {
    if (input[k] !== undefined && !isHex(input[k])) {
      problems.push(`${k} must be six-digit hex like #1a2b3c.`)
    }
  }
  const read = async (k: string, label: string, p: string): Promise<Piece | undefined> => {
    const path = text(k)
    if (!path.startsWith('/')) {
      problems.push(`${k} must be an absolute path.`)
      return undefined
    }
    let source: string
    try {
      source = await $.fs.read(path)
    } catch (error) {
      problems.push(`${label}: cannot read ${path}: ${String(error)}`)
      return undefined
    }
    const piece = readPiece(source, label, p)
    if (typeof piece === 'string') {
      problems.push(piece)
      return undefined
    }
    return piece
  }
  const logo = await read('logoPath', 'Logo', 'L-')
  const scene = await read('scenePath', 'Scene', 'S-')
  if (problems.length > 0 || logo === undefined || scene === undefined) {
    return { deny: problems.join('\n') }
  }

  const place = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(2000, Math.max(0, Math.round(v))) : undefined)
  const opacity = typeof input.sceneOpacity === 'number' ? input.sceneOpacity : 0.45
  const saved: Saved = {
    version: 1,
    name,
    domain,
    brand: {
      primary: input.primary as string,
      secondary: input.secondary as string | undefined,
      accent: input.accent as string | undefined,
    },
    logo,
    scene,
    alt: text('sceneAlt') || `An illustration for ${name}`,
    sceneOpacity: Math.min(0.8, Math.max(0.15, opacity)),
    glassOpacity: typeof input.glassOpacity === 'number' && Number.isFinite(input.glassOpacity) ? Math.min(0.7, Math.max(0.2, input.glassOpacity)) : undefined,
    logoBackground: input.logoBackground as string | undefined,
    logoX: place(input.logoX),
    logoY: place(input.logoY),
    sectionName: text('sectionName').slice(0, 200) || undefined,
    updatedAt: new Date().toISOString(),
  }
  let built
  try {
    built = lookFor(saved)
  } catch (error) {
    return { deny: `The colors were refused: ${String(error)}` }
  }
  const long = tooLong(built.svg)
  if (long !== undefined) {
    return { deny: long }
  }
  const blocking = built.problems.filter(line => line.startsWith("Desktop won't paint"))
  if (blocking.length > 0) {
    return { deny: `${blocking.join('\n')}\nPick a deeper primary or accent color.` }
  }

  const root = await $.session.root()
  await $.store.set(keyFor(root), saved)
  shownKey = keyFor(root)
  shownAt = saved.updatedAt
  const { result } = await show($, saved)

  const lines = [
    result.isDrawn
      ? `Theme for ${name} applied and saved for ${root}.`
      : `Theme for ${name} saved for ${root}, but not drawn here: ${result.reason}`,
    `Backdrop: ${built.svg.length} characters; context layers: ${levelsIn(saved.scene)} (showing ${level}).`,
    ...(built.problems.length > 0 ? [`${built.problems.length} minor contrast notes (borders, switches, diff colors); the theme still paints and message text is unaffected.`] : []),
  ]

  return { result: lines.join('\n') }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'customer-theme',
      description: 'Theme this folder from a customer website (logo, colors, backdrop). "off" removes it.',
      argumentHint: '<url or domain> [sidebar section name] | level <0-5|auto> | off | help',
    })
    await $.tool.register({
      name: TOOL,
      isDeferred: false,
      description:
        'Saves and applies the customer theme for the current working folder: light palette from brand colors, an SVG backdrop scene and the logo pinned top left. Use it only as the last step of /customer-theme.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Company name.' },
          domain: { type: 'string', description: 'The site, e.g. anthropic.com.' },
          primary: { type: 'string', description: 'Main brand color, #rrggbb.' },
          secondary: { type: 'string', description: 'Second brand color, #rrggbb (optional).' },
          accent: { type: 'string', description: 'Link/highlight color if it differs from primary, #rrggbb (optional).' },
          logoPath: { type: 'string', description: 'Absolute path of the logo SVG.' },
          scenePath: { type: 'string', description: 'Absolute path of the scene SVG.' },
          sceneAlt: { type: 'string', description: 'What the scene shows, one short sentence.' },
          sceneOpacity: { type: 'number', description: 'How strongly the scene shows, 0.15 to 0.8. Default 0.45.' },
          glassOpacity: { type: 'number', description: 'How opaque the frosted chat panels are over the scene, 0.2 to 0.7. Default 0.35; raise it if text is hard to read.' },
          logoBackground: { type: 'string', description: 'Card color behind the logo, #rrggbb. Default white.' },
          logoX: { type: 'number', description: 'Logo distance from the window left edge, CSS px. Default 336 (clears the desktop sidebar).' },
          logoY: { type: 'number', description: 'Logo distance from the window top, CSS px. Default 72.' },
          sectionName: { type: 'string', description: 'The sidebar section name the person gave to /customer-theme, if any.' },
        },
        required: ['name', 'domain', 'primary', 'logoPath', 'scenePath', 'sceneAlt'],
      },
    })

    await sync($)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    const started = await next(e)
    if (e.agentId === undefined) {
      // Picks up a folder change or a theme rebuilt in another session; never holds up the turn.
      void sync($).catch(() => undefined)
    }

    return started
  })

  on('command.run', { command: 'customer-theme' }, async ($, e) => {
    const target = e.args.trim()
    const root = await $.session.root()
    const key = keyFor(root)
    const saved = (await $.store.get(key)) as Saved | undefined

    if (target === '') {
      return {
        text: saved
          ? `This folder uses the theme of ${saved.name} (${saved.domain})${saved.sectionName ? `, sidebar section "${saved.sectionName}"` : ''}, set ${saved.updatedAt.slice(0, 10)}. /customer-theme <url> rebuilds it, /customer-theme off removes it, /customer-theme help explains the rest.`
          : 'This folder has no customer theme. Run /customer-theme <url or domain>, or /customer-theme help.',
        isTextDisplayOnly: true,
      }
    }

    if (/^(help|aiuto|ohje|-h|--help|\?)$/i.test(target)) {
      let setting: unknown
      try {
        setting = await $.settings.read({ key: 'language' })
      } catch {
        setting = undefined
      }
      let locale: string | undefined
      try {
        locale = Intl.DateTimeFormat().resolvedOptions().locale
      } catch {
        locale = undefined
      }

      return { text: helpFor(typeof setting === 'string' ? setting : undefined, locale), isTextDisplayOnly: true }
    }

    // `level 3`, `livello auto`, or the bare `auto` / `0`-`5` as shortcuts.
    const asked = /^(?:(level|livello)\s+)?(auto|[0-9])$/i.exec(target)
    if (asked !== null) {
      const value = asked[2] ?? ''
      preview = /^(auto)$/i.test(value) ? undefined : Math.min(MAX_LEVEL, Math.max(0, Math.round(Number(value)) || 0))
      level = -1
      await refreshLevel($)
      const layers = current ? levelsIn(current.scene) : 0

      return {
        text:
          preview === undefined
            ? `Scene layers follow the context again (level ${level} of ${layers}).`
            : `Showing scene level ${preview} of ${layers}. /customer-theme level auto goes back to the context.`,
        isTextDisplayOnly: true,
      }
    }

    if (/^(off|clear|remove|rimuovi|reset)$/i.test(target)) {
      await $.store.delete(key)
      shownKey = key
      shownAt = undefined
      current = undefined
      backdrop = undefined
      await $.theme.clear()

      return { text: saved ? `Removed the ${saved.name} theme from this folder.` : 'This folder had no customer theme.', isTextDisplayOnly: true }
    }

    const [site = '', ...rest] = target.split(/\s+/)
    if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(site)) {
      return {
        text: `"${site}" is not a website. Use /customer-theme <domain> [section name], /customer-theme level <0-5|auto>, /customer-theme off or /customer-theme help.`,
        isTextDisplayOnly: true,
      }
    }
    const section = rest.join(' ').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim().slice(0, 200) || undefined
    const url = /^https?:\/\//i.test(site) ? site : `https://${site}`
    await $.prompt.submit({ text: INSTRUCTIONS(url, root, section), consent: `Typed /customer-theme ${target}` })

    return { text: `Building the customer theme from ${url}...`, isTextDisplayOnly: true }
  })

  on('tool.run', { tool: `mcp__customer-theme__${TOOL}` }, ($, e) =>
    applyTheme($, e).catch((error: unknown) => ({ deny: `The theme could not be applied: ${String(error)}` })),
  ).catch(() => ({ deny: 'The theme could not be applied: the tool ran out of time. Try again.' }))


  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    // Redrawing the backdrop never holds up or fails the event.
    void refreshLevel($).catch(() => undefined)

    return done
  })

  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    // Redrawing the backdrop never holds up or fails the event.
    void refreshLevel($).catch(() => undefined)

    return done
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.scene !== SCENE || (e.surface !== 'desktop' && e.surface !== 'mobile') || backdrop === undefined) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={backdrop.svg} alt={backdrop.alt} isInteractive />
  })
}
