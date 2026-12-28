const { defineConfig } = require('@vue/cli-service')
const path = require('path')

const nodeModules = path.resolve(__dirname, 'node_modules')

module.exports = defineConfig({
  transpileDependencies: true,
  // No source maps in production: cuts build memory (the QA server ran out of RAM) and keeps source private
  productionSourceMap: false,
  configureWebpack: {
    resolve: {
      symlinks: false,
      modules: [nodeModules, 'node_modules'],
    },
    resolveLoader: {
      modules: [nodeModules, 'node_modules'],
    },
    ignoreWarnings: [
      /There are multiple modules with names that only differ in casing/,
    ],
  },
})
