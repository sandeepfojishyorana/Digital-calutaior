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
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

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
    "revision": "f5f759f2c702c158656a73229a4f14cf"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a727711fb24da9caa8160344cd9ddf73"
  }, {
    "url": "pwa-192x192.png",
    "revision": "85c919ba1c5ac1d59a14ea6ba74bb7a7"
  }, {
    "url": "privacy.html",
    "revision": "28944726b6b9fa4b5564a9c7923b96e2"
  }, {
    "url": "index.html",
    "revision": "2b7f396469ad683f8244cd6ab32767d6"
  }, {
    "url": "icon.svg",
    "revision": "441f1ac701a63bde71f3eace52eae513"
  }, {
    "url": "favicon.ico",
    "revision": "9948c365421105c8c448c3b741e90d1c"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "07f3e11ff390638249e7ed3cbd840e45"
  }, {
    "url": "app-logo.webp",
    "revision": "e4d5961bac209e609f94b690605880e3"
  }, {
    "url": "assets/web-DJjqyrwf.js",
    "revision": null
  }, {
    "url": "assets/useDebouncedValue-DX3C4wm1.js",
    "revision": null
  }, {
    "url": "assets/unitConverterEngine-BU5GBPR4.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-Dl_DZoUm.js",
    "revision": null
  }, {
    "url": "assets/react-vendor-dRPDNkXH.js",
    "revision": null
  }, {
    "url": "assets/index-DQ8xkIdN.js",
    "revision": null
  }, {
    "url": "assets/index-Cu9sDocV.css",
    "revision": null
  }, {
    "url": "assets/icons-vendor-BJ-52mWP.js",
    "revision": null
  }, {
    "url": "assets/currencyEngine-CeSRQorp.js",
    "revision": null
  }, {
    "url": "assets/SettingsView-Cy3wFy5T.js",
    "revision": null
  }, {
    "url": "assets/HistoryView-BiA2xwZ0.js",
    "revision": null
  }, {
    "url": "assets/FinanceView-JigBvbzE.js",
    "revision": null
  }, {
    "url": "assets/DateAgeView-BJoxV0SL.js",
    "revision": null
  }, {
    "url": "assets/ConverterView-DNH0h4TQ.js",
    "revision": null
  }, {
    "url": "assets/AdminAdControlPanel-Dk3cF9Z1.js",
    "revision": null
  }, {
    "url": "assets/APKInstallModal-m6rVIqph.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "07f3e11ff390638249e7ed3cbd840e45"
  }, {
    "url": "favicon.ico",
    "revision": "9948c365421105c8c448c3b741e90d1c"
  }, {
    "url": "icon.svg",
    "revision": "441f1ac701a63bde71f3eace52eae513"
  }, {
    "url": "pwa-192x192.png",
    "revision": "85c919ba1c5ac1d59a14ea6ba74bb7a7"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a727711fb24da9caa8160344cd9ddf73"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "f5f759f2c702c158656a73229a4f14cf"
  }, {
    "url": "manifest.webmanifest",
    "revision": "cb9b256ee48b851116d0d91bc0f5c1a6"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/\.apk$/i]
  }));

}));
