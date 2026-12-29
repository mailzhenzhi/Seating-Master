export const SYSTEM_VERSION = {
  version: '3.1.6',
  buildName: 'Windows版',
  releaseDate: '2026-10-24',
  appName: '班級座位編排系統',

  getFullVersionString(): string {
    return `${this.version} (${this.buildName})`;
  },

  getShortVersionString(): string {
    return `v${this.version}`;
  },
};

export default SYSTEM_VERSION;
