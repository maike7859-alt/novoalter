/**
 * Meu Super Pro - Electron Preload Script
 */

import { contextBridge, ipcRenderer } from 'electron';

// Expor API segura para o renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Versão da app
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  
  // Diálogos
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  showSaveDialog: (options: any) => ipcRenderer.invoke('show-save-dialog', options),
  showMessageBox: (options: any) => ipcRenderer.invoke('show-message-box', options),
  
  // Verificar se está no Electron
  isElectron: true,
});

// Tipos para TypeScript
declare global {
  interface Window {
    electronAPI: {
      getAppVersion: () => Promise<string>;
      selectDirectory: () => Promise<string | null>;
      showSaveDialog: (options: any) => Promise<string | null>;
      showMessageBox: (options: any) => Promise<any>;
      isElectron: boolean;
    };
  }
}
