# Chapter 24: files that break the suite's rules

Each file here is wrong on purpose. Together they break every rule the suite writes itself in
`e2e/eslint.config.mjs`, and the Playwright rules it raises to errors. They live outside `e2e/`, so
the suite's own lint and type check never read them. To see the rules fire, in `e2e/`:

```bash
cp -r ../demos/ch24/{tests,setup,components,pages,api,data} .
npm run lint
rm tests/broken.spec.ts setup/broken.setup.ts {components,pages,api,data}/broken.ts
```

`git status` prints nothing new afterwards.
