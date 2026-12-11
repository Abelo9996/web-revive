<div align="center">

# web-revive

Browser game launcher for Flash and Java. Turn an archived game into a playable page and record the result. Try Math Slash or Reversi.

<a href="https://abelo9996.github.io/web-revive/math-slash/">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/demo-still.png">
  <img src="docs/demo.gif" alt="The revived Math Slash title screen has Play, Hint, and Info buttons" width="420">
</picture>
</a>

[![CI](https://github.com/Abelo9996/web-revive/actions/workflows/ci.yml/badge.svg)](https://github.com/Abelo9996/web-revive/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-20%2B-339933?logo=nodedotjs&logoColor=white)](package.json)


<sub>After the intro, choose <strong>Play</strong> and slice the tiles that solve the equation. The <a href="examples/flash-mathslash">Math Slash example</a> includes the original game, its license and the steps to reproduce the recording.</sub>

**Play the revived games in your browser: [Math Slash](https://abelo9996.github.io/web-revive/math-slash/) (Flash) · [Reversi](https://abelo9996.github.io/web-revive/reversi/) (Java applet)**

[Try it](#try-it) · [Use it with your agent](#use-it-with-your-agent) · [Real revivals](#real-revivals) · [How it works](#how-it-works) · [Limits](#what-it-cant-do)

</div>

---

Found an old Flash game or Java applet that no browser will run anymore? Ask your agent to revive it.
web-revive gives it the operations to do that properly: find the embedded game (on a live page or, if the
page is gone, in the Internet Archive), inspect the file and judge whether it can run, fetch the right
runtime (Ruffle for Flash, CheerpJ for Java), package a static site, then open it in a real browser and
prove it works. You get a folder you can put on any static host, and a report of everything that was done
and checked.

## Try it

```bash
npm install -g web-revive          # or run it with npx web-revive ...
npx playwright install chromium    # the browser web-revive drives
```

To try the GPL-licensed Math Slash example from a fresh directory, get the game and its license from
the project repository:

```bash
git clone --depth 1 https://github.com/Abelo9996/web-revive.git
cd web-revive
web-revive revive examples/flash-mathslash/MathSlash.swf --title "Math Slash"
```

For a game you already have, run `web-revive revive /path/to/game.swf` from any directory. You can
also supply a JAR, a dead page URL, a direct game URL, or an Internet Archive capture URL.

It finds the game (recovering it from the Internet Archive if the page is gone), inspects it, fetches the
right runtime, packages a static site, opens it in headless Chrome, runs a short input script to get past
the menu, records a gameplay GIF, writes a report, and starts a preview server you can open:

```
  find examples/flash-mathslash/MathSlash.swf
  inspect MathSlash.swf
  runtime ruffle
  package
  verify (headless Chrome, input script, GIF)
  boots and animates at 58.1 fps

Revived in 10.4s. Boots and animates at 58.1 fps in headless Chrome.
Gameplay GIF: .web-revive/MathSlash/evidence/screenshots/gameplay.gif
Report: .web-revive/MathSlash/evidence/report.md

Play it at: http://127.0.0.1:52891/
```

Pass `--no-serve` to skip the preview server, `--no-gif` to skip the GIF, `--out <dir>` to choose the
workspace, and `--json` for machine-readable output. If a game cannot be revived, `revive` ends with an
honest reason (an AS3 feature gap, a JNI native library, a file found in no capture), not a false success.

The whole flow is still available as separate subcommands (`find`, `inspect`, `runtime`, `package`,
`verify`, `serve`, `report`) when you want to drive a step by hand.

For a Java main class with a dependency, [compile and run the two-JAR example](examples/java-two-jars/). Its browser check saves the marker painted by the support JAR.

## Use it with your agent

[Use it with your agent in the reference](docs/REFERENCE.md#use-it-with-your-agent).

## Real revivals

Math Slash and Reversi have playable pages and reproduction details.

[Real revivals in the reference](docs/REFERENCE.md#real-revivals).

<a id="one-command-five-real-targets"></a>
[One command, five real targets](docs/REFERENCE.md#one-command-five-real-targets)

<a id="driven-step-by-step-01"></a>
[Driven step by step (0.1)](docs/REFERENCE.md#driven-step-by-step-01)

## How it works

[How it works in the reference](docs/REFERENCE.md#how-it-works).

## What it can't do

- Ruffle runs Flash, and its AS1/AS2 support is much more complete than its AS3 support. Many AS3 movies
  run; some use features Ruffle has not implemented yet. `inspect` flags AS3 and `verify` shows what breaks.
- CheerpJ runs JVM bytecode, not native code. A JAR that loads a `.so`/`.dll`/`.jnilib` (JNI) is reported as
  not supported. CheerpJ runs applets on Java 8; newer bytecode may not load.
- Browsers have no raw TCP/UDP sockets. Games that opened sockets (Flash `XMLSocket`, Java `java.net.Socket`)
  will not connect. CheerpJ networking is limited and needs its own backend.
- A game that loaded other files at runtime (more SWFs, XML, server calls) needs those too. `find` can pull
  them from the archive when they exist; server-side calls cannot be revived.
- This is an MVP: one game per run, Ruffle and CheerpJ as the runtimes, Flash and Java as the inputs.

## Rights and licensing

You need the right to share a game before you publish it. web-revive only works on your machine and never
uploads anything. The examples here redistribute only content that may be redistributed: `flash-mathslash`
(Math Slash) and `java-reversi` (Reversi) each ship under their own GPL-3.0 license, kept next to the file;
`flash-bounce` is original MIT work; and `java-foilsim` keeps only a report and screenshot because NASA's
FoilSim states no license. When you revive someone else's game, keep its license with it, or keep only the
report.

## Privacy

Everything runs on your machine. web-revive never calls an LLM and sends no telemetry. The only network
traffic is: the page or file you point it at; the Internet Archive (only when something is missing); the
Ruffle release download from GitHub; and, for Java, the CheerpJ loader, which the packaged page loads from
Leaning Technologies' CDN at runtime. Every request carries a User-Agent naming the tool, and `find` makes
one request at a time. `setup` only touches the three agent config files, backs them up first, and is a dry
run unless you pass `--yes`.

## License

MIT, Copyright (c) 2026 Abel Yagubyan. Revived games keep their own licenses. Ruffle is MIT/Apache-2.0.
CheerpJ is proprietary software from Leaning Technologies (free for personal use; check its license for
commercial use).
