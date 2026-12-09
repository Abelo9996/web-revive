# Run a Java application that uses a second JAR

The application entry point is in `app.jar`. Its window uses a canvas from `support.jar` to paint a green rectangle labeled “Both JARs loaded”. This gives a visible check that the second archive was available to the running program.

From the repository root with Node 20+ and JDK 17+, build the CLI and package the example.

```sh
npm ci
mkdir -p .work/two-jars/classes
javac --release 8 -d .work/two-jars/classes examples/java-two-jars/*.java
jar cf .work/two-jars/app.jar -C .work/two-jars/classes Start.class
jar cf .work/two-jars/support.jar -C .work/two-jars/classes Marker.class
node dist/cli.js package .work/two-jars --kind java --game .work/two-jars/app.jar --main Start --asset .work/two-jars/support.jar
```

Run `node dist/cli.js serve .work/two-jars/site` and open the printed URL. The browser needs network access to the CheerpJ runtime. To save and check the rendered marker in headless Chromium, run the following commands.

```sh
npx playwright install chromium
node examples/java-two-jars/check.mjs .work/two-jars/site .work/two-jars/marker.png
```

The [two-JAR workflow](../../.github/workflows/java-two-jars.yml) runs the same example on Linux and uploads its screenshot. To try a different dependency, replace `Marker`, package its class in the support JAR and update the marker check to match its output.

## Launch the same window from a manifest

To package a single runnable JAR, put both compiled classes in one archive with a named entry point. From the same checkout, after compiling the classes above, run

```sh
jar cfe .work/two-jars/runnable.jar Start -C .work/two-jars/classes .
node dist/cli.js package .work/manifest --kind java --game .work/two-jars/runnable.jar
node examples/java-two-jars/check.mjs .work/manifest/site .work/two-jars/manifest.png
```

The manifest names `Start`. The browser should display the same green rectangle and caption. Compare `manifest.png` with `marker.png` in the workflow artifact to check both launch paths.
