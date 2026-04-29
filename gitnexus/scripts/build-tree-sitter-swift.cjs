#!/usr/bin/env node
/**
 * Build/verify script for vendored tree-sitter-swift@0.7.1.
 *
 * The vendored tree-sitter-swift ships prebuilt native binaries for all
 * supported platforms (darwin-arm64, darwin-x64, linux-*, win32-*).  The
 * package's install script is `node-gyp-build`, which locates the matching
 * prebuild for the current platform and returns the compiled Language
 * object.  There is no `binding.gyp` and no grammar-generation step.
 *
 * This script verifies the grammar was successfully loaded by calling
 * node-gyp-build with the package root and doing a minimal sanity check.
 * On success the grammar is confirmed functional.  On failure we warn and
 * continue — Swift is an optional language and all other languages remain
 * unaffected.
 */
const path = require('path');
const { createRequire } = require('node:module');

const MODULE_NAME = 'tree-sitter-swift';
const pkgRoot = path.join(__dirname, '..');
const swiftPkgRoot = path.join(pkgRoot, 'node_modules', MODULE_NAME);

// Require node-gyp-build using the gitnexus package as the resolution context.
// node-gyp-build is a transitive optionalDependency of gitnexus.
let nodeGypBuild;
try {
  nodeGypBuild = createRequire(path.join(pkgRoot, 'package.json'))('node-gyp-build');
} catch (_) {
  // node-gyp-build is not in the resolution path — this is fine for
  // --ignore-scripts or --omit=optional installs.
  console.warn(`[tree-sitter-swift] node-gyp-build not resolvable: ${_.message}`);
  console.warn('[tree-sitter-swift] Swift parsing will be unavailable.');
  process.exit(0);
}

try {
  // node-gyp-build(packageRoot) returns the compiled Language object directly.
  // The return value is NOT a function — do NOT call it.  The returned object
  // has shape { name: string, language: NAPIExternal<Language> }.
  // Passing swiftPkgRoot lets node-gyp-build search for prebuilds inside the
  // tree-sitter-swift package directory.
  const grammar = nodeGypBuild(swiftPkgRoot);

  if (grammar == null || typeof grammar !== 'object') {
    throw new Error('node-gyp-build returned null or non-object');
  }

  // Verify the grammar is a valid tree-sitter Language by checking it has the
  // expected shape (name string + language NAPI external).
  if (typeof grammar.name !== 'string') {
    throw new Error(`grammar.name is not a string: ${typeof grammar.name}`);
  }
  if (!grammar.language || typeof grammar.language !== 'object') {
    throw new Error(`grammar.language is not an object: ${typeof grammar.language}`);
  }

  // Quick functional test: parse a trivial Swift snippet using the grammar.
  // tree-sitter is a regular dependency so it is always available.
  const Parser = require('tree-sitter');
  const p = new Parser();
  p.setLanguage(grammar);
  const tree = p.parse('class Foo {}');
  if (tree.rootNode.type !== 'source_file') {
    throw new Error(`Parse sanity check failed: expected source_file, got ${tree.rootNode.type}`);
  }

  console.log(`[tree-sitter-swift] Grammar loaded and verified (language name: "${grammar.name}")`);
} catch (err) {
  console.warn(`[tree-sitter-swift] Grammar load failed: ${err.message}`);
  console.warn('[tree-sitter-swift] Swift parsing will be unavailable.  This is expected when');
  console.warn('[tree-sitter-swift] optionalDependencies are skipped (--ignore-scripts or');
  console.warn('[tree-sitter-swift] --omit=optional).  Non-Swift functionality is unaffected.');
  process.exit(0); // never fail — Swift is optional
}
