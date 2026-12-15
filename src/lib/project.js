// Where this project's source code is published. Forks: point this at your own repository.
export const SOURCE_URL = 'https://github.com/miau715/sheet-ghost';

/* global __APP_VERSION__ */
/** This build's version, from package.json (raised before each release). */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
