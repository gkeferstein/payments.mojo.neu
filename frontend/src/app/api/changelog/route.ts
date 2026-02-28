import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    const changelogPath = path.join(process.cwd(), 'public', 'changelog.json');
    
    // Prüfe ob Datei existiert
    if (!fs.existsSync(changelogPath)) {
      return NextResponse.json({ 
        error: 'Changelog not available',
        changelog: [],
        lastUpdated: null
      });
    }
    
    const changelogData = fs.readFileSync(changelogPath, 'utf-8');
    const changelog = JSON.parse(changelogData);
    
    // Sortiere nach Datum (neueste zuerst)
    interface ChangelogEntry {
      date: string;
      [key: string]: unknown;
    }
    (changelog as ChangelogEntry[]).sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    
    const stats = fs.statSync(changelogPath);
    
    return NextResponse.json({
      changelog,
      lastUpdated: stats.mtime.toISOString()
    });
  } catch (error) {
    console.error('Error reading changelog:', error);
    return NextResponse.json({ 
      error: 'Failed to load changelog',
      changelog: [],
      lastUpdated: null
    }, { status: 500 });
  }
}
