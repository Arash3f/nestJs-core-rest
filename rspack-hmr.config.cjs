const nodeExternals = require("webpack-node-externals")

/**
 * Nest CLI Rspack config factory for development HMR.
 *
 * @param {Record<string, unknown>} options - Default Nest Rspack configuration.
 * @param {typeof import("@rspack/core")} rspack - Rspack package reference from the CLI.
 *
 * @returns {Record<string, unknown>} Config with hot-poll entry and HMR plugins.
 */
module.exports = function (options, rspack) {
  const existingWatchOptions =
    options.watchOptions && typeof options.watchOptions === "object" ? options.watchOptions : {}

  return {
    ...options,
    entry: ["@rspack/core/hot/poll?100", options.entry],
    externals: [
      nodeExternals({
        allowlist: [/@rspack\/core\/hot\/poll/],
      }),
    ],
    // Rspack 2 dropped `WatchIgnorePlugin`; ignore via watchOptions instead.
    watchOptions: {
      ...existingWatchOptions,
      ignored: [/\.js$/, /\.d\.ts$/],
    },
    plugins: [
      ...(Array.isArray(options.plugins) ? options.plugins : []),
      new rspack.HotModuleReplacementPlugin(),
    ],
  }
}
