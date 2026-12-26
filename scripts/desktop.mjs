// Use a fresh web bundle on every build. The desktop package has only devDependencies.
import { cpSync, rmSync } from 'node:fs'
rmSync('desktop/www', { recursive: true, force: true })
cpSync('native-dist', 'desktop/www', { recursive: true })
