/** True for this computer and home-network addresses, where a dev server has no https. */
export const isLocal = (host: string) =>
  /^(localhost|\[::1\]|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|.+\.(localhost|local|test))$/.test(host)
