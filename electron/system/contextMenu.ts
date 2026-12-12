import { execFile } from 'child_process';
import { app } from 'electron';

const REG_KEY = 'HKCU\\Software\\Classes\\*\\shell\\MorphConvert';
const REG_COMMAND_KEY = `${REG_KEY}\\command`;

function runReg(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile('reg.exe', args, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr?.trim() || error.message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

export async function isContextMenuEnabled(): Promise<boolean> {
  if (process.platform !== 'win32') {
    return false;
  }
  try {
    await runReg(['query', REG_KEY]);
    return true;
  } catch {
    return false;
  }
}

export async function enableContextMenu(): Promise<{ enabled: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { enabled: false, error: 'Context menu integration is only supported on Windows.' };
  }

  try {
    const command = app.isPackaged
      ? `"${process.execPath}" --convert "%1"`
      : `"${process.execPath}" "${app.getAppPath()}" --convert "%1"`;

    await runReg(['add', REG_KEY, '/ve', '/t', 'REG_SZ', '/d', 'Convert with Morph...', '/f']);
    await runReg(['add', REG_KEY, '/v', 'Icon', '/t', 'REG_SZ', '/d', process.execPath, '/f']);
    await runReg(['add', REG_COMMAND_KEY, '/ve', '/t', 'REG_SZ', '/d', command, '/f']);

    return { enabled: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { enabled: false, error: message };
  }
}

export async function disableContextMenu(): Promise<{ enabled: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { enabled: false };
  }

  try {
    await runReg(['delete', REG_KEY, '/f']);
    return { enabled: false };
  } catch (err) {
    const stillEnabled = await isContextMenuEnabled();
    if (!stillEnabled) {
      return { enabled: false };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { enabled: true, error: message };
  }
}
