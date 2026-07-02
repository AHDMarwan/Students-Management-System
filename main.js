const { app, BrowserWindow } = require('electron');
const path = require('path');
const { fork } = require('child_process');

let mainWindow;
let serverProcess;

function createWindow() {
  // 1. تشغيل سيرفر Node.js (server.js) في عملية منفصلة
  serverProcess = fork(path.join(__dirname, 'server.js'));

  // 2. إنشاء نافذة البرنامج
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "MadrassaBridge PRO",
    autoHideMenuBar: true, // إخفاء القائمة العلوية لشكل احترافي
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // 3. انتظر قليلاً ليتأكد من تشغيل السيرفر ثم افتح الصفحة
  setTimeout(() => {
    mainWindow.loadURL('http://localhost:3000/surveillant.html'); 
  }, 2000);

  mainWindow.on('closed', () => {
    mainWindow = null;
    // إغلاق السيرفر عند إغلاق البرنامج
    if (serverProcess) serverProcess.kill();
  });
}

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) serverProcess.kill();
    app.quit();
  }
});