const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getDataDir: () => ipcRenderer.invoke('get-data-dir'),
  loadLocalData: () => ipcRenderer.invoke('load-local-data'),
  saveLocalData: (data) => ipcRenderer.invoke('save-local-data', data),
  deleteClass: (classId, folderName) => ipcRenderer.invoke('delete-class', { classId, folderName }),
  saveLicense: (license) => ipcRenderer.invoke('save-license', license),
  loadLicense: () => ipcRenderer.invoke('load-license'),
  openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
  recordOperationLog: (logEntry) => ipcRenderer.invoke('record-operation-log', logEntry),
  getOperationLogDates: () => ipcRenderer.invoke('get-operation-log-dates'),
  getOperationLogsByDate: (dateStr) => ipcRenderer.invoke('get-operation-logs-by-date', dateStr),
  getAllOperationLogs: () => ipcRenderer.invoke('get-all-operation-logs'),
  saveAllOperationLogs: (logsMap) => ipcRenderer.invoke('save-all-operation-logs', logsMap),
});
