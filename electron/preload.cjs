/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('heroesRaceDesktop', {
  isDesktop: true,
  platform: process.platform,
  appVersion: '1.1.0',
  setFullscreen: (fullscreen) => ipcRenderer.invoke('desktop:set-fullscreen', Boolean(fullscreen)),
  isFullscreen: () => ipcRenderer.invoke('desktop:is-fullscreen'),
  setWindowSize: (width, height) =>
    ipcRenderer.invoke('desktop:set-window-size', Number(width), Number(height)),
  getWindowSize: () => ipcRenderer.invoke('desktop:get-window-size'),
  quitApp: () => ipcRenderer.invoke('desktop:quit'),
});
