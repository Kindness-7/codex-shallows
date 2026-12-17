// Prefer an explicit browser, then Chrome on macOS, then Playwright's
// own Chromium. Only development commands use this helper.
const fs=require('node:fs');
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
module.exports=process.env.CHROME_PATH || (fs.existsSync(chrome)?chrome:undefined);
