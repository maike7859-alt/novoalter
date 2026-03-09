/**
 * Meu Super Pro - Electron Main Process
 */

import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let serverProcess: ChildProcess | null = null;

// Iniciar servidor Node.js
function startServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    const serverPath = path.join(__dirname, '../server/index.js');
    
    serverProcess = spawn('node', [serverPath], {
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'production' }
    });

    serverProcess.stdout?.on('data', (data) => {
      console.log(`[Server]: ${data}`);
      if (data.toString().includes('Servidor Iniciado')) {
        resolve();
      }
    });

    serverProcess.stderr?.on('data', (data) => {
      console.error(`[Server Error]: ${data}`);
    });

    serverProcess.on('error', (err) => {
      reject(err);
    });

    // Timeout de 30 segundos
    setTimeout(() => {
      if (serverProcess) {
        resolve();
      }
    }, 30000);
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: 'Meu Super Pro - Gestão de Faturas',
    icon: path.join(__dirname, '../assets/icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
    center: true,
  });

  // Carregar a aplicação
  const isDev = process.env.NODE_ENV === 'development';
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Mostrar janela quando estiver pronta
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  // Abrir links externos no navegador padrão
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Eventos IPC
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('select-directory', async () => {
  if (!mainWindow) return null;
  
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Selecionar Pasta'
  });
  
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('show-save-dialog', async (event, options) => {
  if (!mainWindow) return null;
  
  const result = await dialog.showSaveDialog(mainWindow, {
    title: options.title || 'Guardar Ficheiro',
    defaultPath: options.defaultPath,
    filters: options.filters || [
      { name: 'Todos os ficheiros', extensions: ['*'] }
    ]
  });
  
  return result.canceled ? null : result.filePath;
});

ipcMain.handle('show-message-box', async (event, options) => {
  if (!mainWindow) return { response: 0 };
  
  return await dialog.showMessageBox(mainWindow, {
    type: options.type || 'info',
    title: options.title || 'Meu Super Pro',
    message: options.message,
    detail: options.detail,
    buttons: options.buttons || ['OK'],
    defaultId: options.defaultId || 0,
    cancelId: options.cancelId || 0,
  });
});

// Inicialização do app
app.whenReady().then(async () => {
  try {
    // Iniciar servidor
    console.log('🚀 A iniciar servidor...');
    await startServer();
    
    // Criar janela
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (err) {
    console.error('❌ Erro ao iniciar:', err);
    dialog.showErrorBox(
      'Erro ao iniciar',
      'Não foi possível iniciar o servidor. Verifique se o PostgreSQL está em execução.'
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  // Encerrar servidor
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // Encerrar servidor antes de sair
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});
