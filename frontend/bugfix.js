/*
 * This is a bug fix script to correct the double negative in marginLeft style
 * Found in multiple files: `-normalize(-1)` should be `normalize(1)`
 * 
 * To run this script:
 * 1. Make sure you have Node.js installed
 * 2. Save this file as bugfix.js
 * 3. Run with: node bugfix.js
 */

const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);

const rootDir = './app'; // Start in the app directory

// Function to walk through directories recursively
async function walk(dir) {
  const files = await readdir(dir);
  const allFiles = [];
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stats = await stat(filePath);
    
    if (stats.isDirectory()) {
      const subDirFiles = await walk(filePath);
      allFiles.push(...subDirFiles);
    } else if (stats.isFile() && (filePath.endsWith('.tsx') || filePath.endsWith('.jsx'))) {
      allFiles.push(filePath);
    }
  }
  
  return allFiles;
}

// Function to fix the file content
function fixFileContent(content) {
  // Replace the double negative pattern
  return content.replace(
    /marginLeft:\s*-normalize\(-1\)/g, 
    'marginLeft: normalize(1)'
  );
}

// Main function to process all files
async function main() {
  try {
    console.log('Starting bug fix for double negative normalize...');
    const files = await walk(rootDir);
    let fixedCount = 0;
    
    for (const file of files) {
      const content = await readFile(file, 'utf8');
      
      if (content.includes('marginLeft: -normalize(-1)')) {
        console.log(`Fixing file: ${file}`);
        const fixedContent = fixFileContent(content);
        await writeFile(file, fixedContent, 'utf8');
        fixedCount++;
      }
    }
    
    console.log(`Bug fix completed! Fixed ${fixedCount} files.`);
  } catch (error) {
    console.error('Error:', error);
  }
}

main(); 