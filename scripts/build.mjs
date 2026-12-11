import { build } from 'esbuild'

const hostReactPlugin = {
  name: 'dsh-host-react',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'dsh-host-react' }))
    pluginBuild.onLoad({ filter: /.*/, namespace: 'dsh-host-react' }, () => ({
      contents: 'module.exports = __hostRequire("react");',
      loader: 'js',
    }))
  },
}

await build({
  entryPoints: ['src/client/index.js'],
  outfile: 'client.js',
  bundle: true,
  format: 'iife',
  globalName: '__dshPanelPlugin',
  platform: 'browser',
  target: ['es2022'],
  loader: { '.css': 'text' },
  plugins: [hostReactPlugin],
  banner: {
    js: `window.__ModuleLoader__.load({\n  id: 'dsh-panel',\n  factory(__hostRequire) {`,
  },
  footer: {
    js: `    return __dshPanelPlugin.default ?? __dshPanelPlugin;\n  },\n});`,
  },
})
