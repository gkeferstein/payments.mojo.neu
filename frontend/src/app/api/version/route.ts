import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    // Versuche zuerst die Version aus der version.json zu lesen (wird vom CI/CD generiert)
    const versionPath = path.join(process.cwd(), 'public', 'version.json');
    
    if (fs.existsSync(versionPath)) {
      const versionData = fs.readFileSync(versionPath, 'utf-8');
      const { version } = JSON.parse(versionData);
      return NextResponse.json({ version });
    }
    
    // Fallback: Lese aus package.json
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      const version = packageJson.version ? `v${packageJson.version}` : 'v0.0.0';
      return NextResponse.json({ version });
    }
    
    return NextResponse.json({ version: 'v0.0.0' });
  } catch (error) {
    console.error('Error reading version:', error);
    return NextResponse.json({ version: 'v0.0.0' });
  }
}
