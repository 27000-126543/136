const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'src/models');
const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.ts') && f !== 'index.ts');

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const newLines = [];
  
  let inClass = false;
  let className = '';
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    if (line.includes('export class')) {
      inClass = true;
      className = line.match(/export class (\w+)/)?.[1] || '';
      newLines.push(line);
      continue;
    }
    
    if (inClass && line.trim() === '}' && !lines.slice(i + 1).some(l => l.trim() && !l.trim().startsWith('//'))) {
      inClass = false;
    }
    
    if (inClass) {
      const trimmed = line.trim();
      
      if (trimmed.match(/^@\w+/) || trimmed === '' || trimmed.startsWith('//')) {
        newLines.push(line);
        continue;
      }
      
      if (trimmed.startsWith('readonly createdAt!') || 
          trimmed.startsWith('readonly updatedAt!') || 
          trimmed.startsWith('readonly deletedAt!')) {
        const indent = line.match(/^\s*/)?.[0] || '';
        newLines.push(line.replace('readonly ', 'declare readonly ').replace('!', ''));
        continue;
      }
      
      if (trimmed.match(/^\w+\??:\s*\w+.*;$/)) {
        const indent = line.match(/^\s*/)?.[0] || '';
        if (!trimmed.startsWith('declare ')) {
          newLines.push(line.replace(trimmed, `declare ${trimmed}`));
        } else {
          newLines.push(line);
        }
        continue;
      }
    }
    
    newLines.push(line);
  }
  
  const newContent = newLines.join('\n');
  if (newContent !== content) {
    fs.writeFileSync(filePath, newContent, 'utf-8');
    console.log(`Fixed: ${path.basename(filePath)}`);
  } else {
    console.log(`No changes: ${path.basename(filePath)}`);
  }
}

console.log('Fixing model files...\n');
files.forEach(file => {
  fixFile(path.join(modelsDir, file));
});
console.log('\nDone!');
