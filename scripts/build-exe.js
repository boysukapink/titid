/**
 * Windows EXE Builder Helper (Node.js SEA / Portable Launcher)
 * Builds a standalone Windows .exe launcher using PowerShell + C# csc.exe (built into Windows .NET Framework)
 * that launches LP Generator Studio cleanly without external dependencies.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
fs.mkdirSync(DIST, { recursive: true });

const csSource = `
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

class LPGeneratorLauncher {
    static void Main() {
        string exeDir = AppDomain.CurrentDomain.BaseDirectory;
        string appDir = File.Exists(Path.Combine(exeDir, "server.js"))
            ? exeDir
            : Directory.GetParent(exeDir.TrimEnd(Path.DirectorySeparatorChar)).FullName;

        string serverPath = Path.Combine(appDir, "server.js");
        if (!File.Exists(serverPath)) {
            Console.WriteLine("server.js tidak ditemukan di: " + appDir);
            Console.ReadKey();
            return;
        }

        var psi = new ProcessStartInfo {
            FileName = "node",
            Arguments = "\\"" + serverPath + "\\"",
            WorkingDirectory = appDir,
            UseShellExecute = false
        };

        Console.WriteLine("=======================================================");
        Console.WriteLine("  LP GENERATOR STUDIO — Starting...");
        Console.WriteLine("  URL: http://127.0.0.1:3777");
        Console.WriteLine("=======================================================");

        var proc = Process.Start(psi);
        Thread.Sleep(1500);
        try {
            Process.Start(new ProcessStartInfo("http://127.0.0.1:3777") { UseShellExecute = true });
        } catch {}
        proc.WaitForExit();
    }
}
`;

const csPath = path.join(DIST, 'LPGeneratorLauncher.cs');
const exePath = path.join(ROOT, 'LP-Generator-Studio.exe');
fs.writeFileSync(csPath, csSource, 'utf8');

const cscCandidates = [
  'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',
  'C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe'
];
const csc = cscCandidates.find(p => fs.existsSync(p));
if (!csc) {
  console.error('csc.exe (.NET Framework compiler) tidak ditemukan. Gunakan Start-LP-Generator.bat.');
  process.exit(1);
}

execSync(`"${csc}" /nologo /optimize+ /out:"${exePath}" "${csPath}"`, { stdio: 'inherit' });
fs.rmSync(DIST, { recursive: true, force: true });
console.log('✓ Windows EXE created:', exePath);
