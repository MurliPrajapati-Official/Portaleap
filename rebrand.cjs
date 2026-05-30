const fs = require('fs');
const path = require('path');

const directories = [
  path.join(__dirname, 'src'),
  path.join(__dirname, 'backend-worker', 'src'),
  __dirname
];

const extensions = ['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.md', '.sql'];
const skipDirs = ['node_modules', '.git', 'dist', 'build', '.gemini'];

function processDirectory(dir) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!skipDirs.includes(file)) {
        processDirectory(fullPath);
      }
    } else {
      const ext = path.extname(fullPath);
      if (extensions.includes(ext)) {
        let content = fs.readFileSync(fullPath, 'utf8');
        let modified = false;

        // Replace case sensitive variations
        if (content.includes('AgencyFlow')) {
          content = content.replace(/AgencyFlow/g, 'OmniFlow');
          modified = true;
        }
        if (content.includes('agencyflow')) {
          content = content.replace(/agencyflow/g, 'omniflow');
          modified = true;
        }
        if (content.includes('Agencyflow')) {
          content = content.replace(/Agencyflow/g, 'Omniflow');
          modified = true;
        }

        if (modified) {
          fs.writeFileSync(fullPath, content, 'utf8');
          console.log(`Rebranded: ${fullPath}`);
        }
      }
    }
  }
}

directories.forEach(processDirectory);
console.log('Rebranding complete!');
