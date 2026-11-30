/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "cf7a3c0983c4e3a48f009491ce7d8811"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c4eff493d14ff44833b1a87f06db749b"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d5cde3ba4675486469ed45cd5bd96190"
  }, {
    "url": "index.html",
    "revision": "ea7803ad454d1066dc9eefd0a2e51a6b"
  }, {
    "url": "icon.svg",
    "revision": "3a628a396745e08398fa8c6351e95c97"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "eda683ccfb13c045b91b7732b54d2ef3"
  }, {
    "url": "assets/web-D-pCciSO.js",
    "revision": null
  }, {
    "url": "assets/web-B_yhHCvL.js",
    "revision": null
  }, {
    "url": "assets/index-DhbboqvG.js",
    "revision": null
  }, {
    "url": "assets/index-BNxxoB27.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "eda683ccfb13c045b91b7732b54d2ef3"
  }, {
    "url": "icon.svg",
    "revision": "3a628a396745e08398fa8c6351e95c97"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d5cde3ba4675486469ed45cd5bd96190"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c4eff493d14ff44833b1a87f06db749b"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "cf7a3c0983c4e3a48f009491ce7d8811"
  }, {
    "url": "manifest.webmanifest",
    "revision": "29ef612b5dfdb01e49cbd8380f7690e6"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
