import log from "electron-log/main.js";

// Must be imported first from main.js so later modules' console.* hit the file.
log.initialize();
log.transports.file.maxSize = 5 * 1024 * 1024; // 5 MB
Object.assign(console, log.functions);

export default log;
